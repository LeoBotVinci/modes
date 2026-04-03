import { app, BrowserWindow, ipcMain, dialog, screen } from "electron";
import path from "node:path";
import fs from "node:fs";
import { spawn } from "node:child_process";
import started from "electron-squirrel-startup";

if (started) app.quit();

function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
    backgroundColor: "#111111",
    title: "Modes",
  });

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    win.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
    win.webContents.openDevTools();
  } else {
    win.loadFile(path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`));
  }
}

// --- File System Helpers ---

ipcMain.handle("fs:list", async (_, folderPath) => {
  try {
    const resolved = path.resolve(folderPath);
    if (!fs.existsSync(resolved)) return { success: false, error: "Folder not found" };
    const entries = fs.readdirSync(resolved, { withFileTypes: true });
    const files = entries.map(entry => ({
      name: entry.name,
      path: path.join(resolved, entry.name),
      isDirectory: entry.isDirectory(),
      size: entry.isDirectory() ? 0 : fs.statSync(path.join(resolved, entry.name)).size,
    }));
    return { success: true, files };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// --- Node Registry ---

function getRegistryPath() {
  const dir = path.join(app.getPath("userData"), "modes");
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, "registry.json");
}

function loadRegistry() {
  const p = getRegistryPath();
  if (!fs.existsSync(p)) return [];
  try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return []; }
}

function saveRegistry(entries) {
  fs.writeFileSync(getRegistryPath(), JSON.stringify(entries, null, 2));
}

ipcMain.handle("registry:list", () => {
  const registered = loadRegistry().map(entry => {
    try {
      const manifest = JSON.parse(fs.readFileSync(path.join(entry.path, "node.json"), "utf8"));
      return { ...manifest, _path: entry.path };
    } catch { return null; }
  }).filter(Boolean);

  // Auto-discover built-in nodes from the project's nodes/ directory
  // In dev: app.getAppPath() → .vite/build, so walk up to project root
  let projectRoot = app.getAppPath();
  if (projectRoot.includes(".vite")) {
    projectRoot = path.resolve(projectRoot, "..", "..");
  }
  const builtInDir = path.join(projectRoot, "nodes");
  let builtIn = [];
  if (fs.existsSync(builtInDir)) {
    const dirs = fs.readdirSync(builtInDir, { withFileTypes: true }).filter(d => d.isDirectory());
    for (const dir of dirs) {
      const manifestPath = path.join(builtInDir, dir.name, "node.json");
      if (!fs.existsSync(manifestPath)) continue;
      try {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
        // Skip if already in the user registry
        if (registered.some(r => r.id === manifest.id)) continue;
        builtIn.push({ ...manifest, _path: path.join(builtInDir, dir.name) });
      } catch { /* skip malformed */ }
    }
  }

  return [...builtIn, ...registered];
});

ipcMain.handle("registry:add", async () => {
  const result = await dialog.showOpenDialog({ title: "Select your program folder", properties: ["openDirectory"] });
  if (result.canceled || !result.filePaths.length) return { success: false };
  const folderPath = result.filePaths[0];
  const manifestPath = path.join(folderPath, "node.json");
  if (!fs.existsSync(manifestPath)) {
    return { success: false, error: "No node.json found in that folder. Ask Copilot to generate one." };
  }
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    const entries = loadRegistry();
    if (!entries.find(e => e.path === folderPath)) {
      entries.push({ id: manifest.id, path: folderPath });
      saveRegistry(entries);
    }
    return { success: true, manifest: { ...manifest, _path: folderPath } };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle("registry:remove", (_, nodeId) => {
  saveRegistry(loadRegistry().filter(e => e.id !== nodeId));
  return { success: true };
});

ipcMain.handle("dialog:openPath", async (_, { type }) => {
  const result = await dialog.showOpenDialog({
    properties: [type === "folder" ? "openDirectory" : "openFile"],
  });
  return result.canceled || !result.filePaths.length ? null : result.filePaths[0];
});

// --- Element Picker (Puppeteer) ---
ipcMain.handle("browser:pickElement", async (_, { url }) => {
  let puppeteer;
  try {
    puppeteer = await import("puppeteer");
  } catch (e) {
    return { error: "Puppeteer not installed" };
  }

  const browser = await puppeteer.default.launch({
    headless: false,
    defaultViewport: null,
    args: ["--start-maximized"],
  });

  const page = (await browser.pages())[0] || await browser.newPage();
  await page.goto(url, { waitUntil: "networkidle2", timeout: 30000 });

  // Create a promise that resolves when user picks an element
  let pickedSelector = "";
  const pickedPromise = new Promise((resolve) => {
    page.exposeFunction("__modesPickResult__", (sel) => {
      pickedSelector = sel;
      resolve();
    });
  });

  // Inject the picker UI into the page
  await page.evaluate(() => {
    let lastEl = null;
    const overlay = document.createElement("div");
    overlay.id = "__modes_picker_overlay__";
    overlay.style.cssText = "position:fixed;top:0;left:0;right:0;padding:10px;background:rgba(59,130,246,0.95);color:#fff;font:bold 14px sans-serif;text-align:center;z-index:2147483647;pointer-events:none;";
    overlay.textContent = "🎯 Hover over an element and click to select it. Press Escape to cancel.";
    document.body.appendChild(overlay);

    function getSelector(el) {
      if (el.id) return "#" + CSS.escape(el.id);
      const parts = [];
      while (el && el !== document.body && el !== document.documentElement) {
        let sel = el.tagName.toLowerCase();
        if (el.id) { parts.unshift("#" + CSS.escape(el.id)); break; }
        if (el.className && typeof el.className === "string") {
          const cls = el.className.trim().split(/\s+/).filter(c => c.length > 0 && !/^[0-9]/.test(c));
          if (cls.length) sel += "." + cls.map(c => CSS.escape(c)).join(".");
        }
        const parent = el.parentElement;
        if (parent) {
          const siblings = Array.from(parent.children).filter(c => c.tagName === el.tagName);
          if (siblings.length > 1) sel += ":nth-of-type(" + (siblings.indexOf(el) + 1) + ")";
        }
        parts.unshift(sel);
        el = el.parentElement;
      }
      return parts.join(" > ");
    }

    document.addEventListener("mousemove", function onMove(e) {
      if (lastEl) lastEl.style.outline = lastEl.__modesOldOutline || "";
      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (el && el !== overlay && !overlay.contains(el)) {
        lastEl = el;
        el.__modesOldOutline = el.style.outline;
        el.style.outline = "3px solid #3b82f6";
        overlay.textContent = "🎯 " + getSelector(el);
      }
    }, true);

    document.addEventListener("click", function onClick(e) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const sel = (el && el !== overlay) ? getSelector(el) : "";
      if (lastEl) lastEl.style.outline = lastEl.__modesOldOutline || "";
      overlay.remove();
      window.__modesPickResult__(sel);
    }, true);

    document.addEventListener("keydown", function onKey(e) {
      if (e.key === "Escape") {
        if (lastEl) lastEl.style.outline = lastEl.__modesOldOutline || "";
        overlay.remove();
        window.__modesPickResult__("");
      }
    }, true);
  });

  // Wait for the user to pick or press Escape
  await pickedPromise;
  await browser.close();
  return { selector: pickedSelector };
});

// --- Screenshot Area Selection ---
ipcMain.handle("screenshot:selectArea", async () => {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.size;

  const tmpHtml = path.join(app.getPath("temp"), "modes_screenshot_overlay.html");
  fs.writeFileSync(tmpHtml, `<!DOCTYPE html>
<html><head><style>
* { margin: 0; padding: 0; }
body { cursor: crosshair; overflow: hidden; background: rgba(0,0,0,0.3); width: 100vw; height: 100vh; }
#selection { position: absolute; border: 2px solid #ec4899; background: rgba(236,72,153,0.15); display: none; pointer-events: none; }
#info { position: fixed; top: 20px; left: 50%; transform: translateX(-50%); background: rgba(236,72,153,0.95); color: white; font: bold 14px sans-serif; padding: 8px 20px; border-radius: 8px; z-index: 10; pointer-events: none; }
#coords { position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); background: rgba(0,0,0,0.8); color: white; font: 13px monospace; padding: 6px 16px; border-radius: 6px; z-index: 10; pointer-events: none; display: none; }
</style></head><body>
<div id="info">&#128248; Click and drag to select the capture area. Press Escape to cancel.</div>
<div id="coords"></div>
<div id="selection"></div>
<script>
var sel = document.getElementById('selection');
var coordsEl = document.getElementById('coords');
var startX = 0, startY = 0, dragging = false;
window.__screenshotResult__ = null;

document.addEventListener('mousedown', function(e) {
  startX = e.clientX; startY = e.clientY;
  sel.style.left = startX + 'px'; sel.style.top = startY + 'px';
  sel.style.width = '0px'; sel.style.height = '0px';
  sel.style.display = 'block';
  coordsEl.style.display = 'block';
  dragging = true;
});

document.addEventListener('mousemove', function(e) {
  if (!dragging) return;
  var x = Math.min(startX, e.clientX), y = Math.min(startY, e.clientY);
  var w = Math.abs(e.clientX - startX), h = Math.abs(e.clientY - startY);
  sel.style.left = x + 'px'; sel.style.top = y + 'px';
  sel.style.width = w + 'px'; sel.style.height = h + 'px';
  coordsEl.textContent = x + ', ' + y + ' - ' + w + ' x ' + h;
});

document.addEventListener('mouseup', function(e) {
  if (!dragging) return;
  dragging = false;
  var x = Math.min(startX, e.clientX), y = Math.min(startY, e.clientY);
  var w = Math.abs(e.clientX - startX), h = Math.abs(e.clientY - startY);
  if (w > 5 && h > 5) {
    window.__screenshotResult__ = JSON.stringify({
      x: x, y: y, width: w, height: h,
      screenWidth: window.screen.width, screenHeight: window.screen.height
    });
  }
});

document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') { window.__screenshotResult__ = 'CANCEL'; }
});
</script></body></html>`);

  const overlay = new BrowserWindow({
    x: 0, y: 0, width, height,
    frame: false, transparent: true, alwaysOnTop: true,
    resizable: false, skipTaskbar: true, fullscreen: true,
    webPreferences: { contextIsolation: false },
  });

  overlay.loadFile(tmpHtml);

  return new Promise((resolve) => {
    let done = false;
    const poll = setInterval(async () => {
      if (done || overlay.isDestroyed()) { clearInterval(poll); return; }
      try {
        const val = await overlay.webContents.executeJavaScript("window.__screenshotResult__");
        if (val) {
          done = true;
          clearInterval(poll);
          if (!overlay.isDestroyed()) overlay.destroy();
          try { fs.unlinkSync(tmpHtml); } catch {}
          if (val === "CANCEL") resolve(null);
          else { try { resolve(JSON.parse(val)); } catch { resolve(null); } }
        }
      } catch { /* overlay may be destroyed */ }
    }, 100);

    overlay.on("closed", () => {
      if (!done) { done = true; clearInterval(poll); resolve(null); }
      try { fs.unlinkSync(tmpHtml); } catch {}
    });
  });
});

// --- Pipeline Save/Load ---

function getModesDir() {
  const dir = path.join(app.getPath("userData"), "modes", "workflows");
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

ipcMain.handle("pipeline:save", async (_, { data, defaultName }) => {
  const fileName = `${defaultName.replace(/[<>:"/\\|?*]/g, "_")}.modes.json`;
  const filePath = path.join(getModesDir(), fileName);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  return { success: true, name: defaultName };
});

ipcMain.handle("pipeline:saveAs", async (_, { data, defaultName }) => {
  const result = await dialog.showSaveDialog({
    title: "Save Pipeline As",
    defaultPath: path.join(getModesDir(), `${defaultName}.modes.json`),
    filters: [{ name: "Modes Pipeline", extensions: ["modes.json"] }],
  });
  if (result.canceled || !result.filePath) return { success: false };
  fs.writeFileSync(result.filePath, JSON.stringify(data, null, 2));
  const name = path.basename(result.filePath, ".modes.json");
  return { success: true, name };
});

ipcMain.handle("pipeline:list", () => {
  const dir = getModesDir();
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(f => f.endsWith(".modes.json"))
    .map(f => {
      const filePath = path.join(dir, f);
      const stat = fs.statSync(filePath);
      let nodeCount = 0;
      try {
        const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
        nodeCount = data.nodes?.length || 0;
      } catch {}
      return {
        name: f.replace(".modes.json", ""),
        fileName: f,
        path: filePath,
        modified: stat.mtime.toISOString(),
        nodeCount,
      };
    })
    .sort((a, b) => new Date(b.modified) - new Date(a.modified));
});

ipcMain.handle("pipeline:open", (_, filePath) => {
  try {
    return { success: true, data: JSON.parse(fs.readFileSync(filePath, "utf8")) };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle("pipeline:delete", (_, filePath) => {
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle("pipeline:load", async () => {
  const result = await dialog.showOpenDialog({
    title: "Open Pipeline",
    filters: [{ name: "Modes Pipeline", extensions: ["modes.json"] }],
    properties: ["openFile"],
  });
  if (result.canceled || !result.filePaths.length) return { success: false };
  try {
    return { success: true, data: JSON.parse(fs.readFileSync(result.filePaths[0], "utf8")) };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// --- Pipeline Execution ---

ipcMain.handle("pipeline:run", async (event, { nodes, edges, nodeDefinitions }) => {
  const sorted = topologicalSort(nodes, edges);
  const outputs = {};

  // Pre-resolve data-source nodes (no run command) so their values are available
  // to upstream action nodes that connect to them (supports left-to-right flow)
  const dataSourceValues = {};
  for (const node of nodes) {
    const def = nodeDefinitions.find(d => d.id === node.data.definitionId);
    if (def && (!def.run || !def.run.cmd)) {
      dataSourceValues[node.id] = { ...node.data.inputValues };
    }
  }

  for (const node of sorted) {
    const def = nodeDefinitions.find(d => d.id === node.data.definitionId);
    if (!def) continue;
    const inputs = {};
    for (const input of (def.inputs || [])) {
      const edge = edges.find(e => e.target === node.id && e.targetHandle === input.id);
      if (edge) {
        inputs[input.id] = (outputs[edge.source] || {})[edge.sourceHandle] ?? "";
      } else {
        inputs[input.id] = node.data.inputValues?.[input.id] ?? "";
      }
    }

    // Auto-inject destination from downstream data-source folder nodes
    if (def.run && def.run.cmd && !inputs.destination) {
      // Method 1: Check edges from this node to data-source nodes
      const outEdges = edges.filter(e => e.source === node.id);
      for (const e of outEdges) {
        const targetNode = nodes.find(x => x.id === e.target);
        if (!targetNode) continue;
        const targetDef = nodeDefinitions.find(x => x.id === targetNode.data.definitionId);
        if (!targetDef || (targetDef.run && targetDef.run.cmd)) continue;
        const destPath = targetNode.data.inputValues?.folder_path;
        if (destPath) {
          inputs.destination = destPath;
          break;
        }
      }
      // Method 2: If still no destination, find any unconnected folder data-source
      // that isn't already providing input to this node
      if (!inputs.destination) {
        const inputSourceIds = new Set(
          edges.filter(e => e.target === node.id).map(e => e.source)
        );
        for (const n of nodes) {
          if (inputSourceIds.has(n.id)) continue;
          if (n.id === node.id) continue;
          const nDef = nodeDefinitions.find(x => x.id === n.data.definitionId);
          if (!nDef || (nDef.run && nDef.run.cmd)) continue;
          const destPath = n.data.inputValues?.folder_path;
          if (destPath) {
            inputs.destination = destPath;
            break;
          }
        }
      }
      if (inputs.destination) {
        event.sender.send("pipeline:log", {
          nodeId: node.id, message: `↳ destination ← ${inputs.destination}`, type: "info",
        });
      }
    }

    // Auto-inject any extra inputValues not covered by declared inputs
    // (e.g., rename_options stored by custom node renderers)
    if (def.run && def.run.cmd && node.data.inputValues) {
      for (const [key, val] of Object.entries(node.data.inputValues)) {
        if (!(key in inputs) && val) {
          inputs[key] = val;
        }
      }
    }

    event.sender.send("pipeline:log", { nodeId: node.id, message: `▶ Running: ${def.name} | inputs: ${JSON.stringify(Object.keys(inputs))}`, type: "info" });
    try {
      let result;
      if (!def.run || !def.run.cmd) {
        // Data-source node (e.g., folder) — build outputs from inputValues
        result = { ...node.data.inputValues, ...inputs };
        // For folder nodes: always use user-entered path (edge inputs may carry non-path data)
        const folderPath = node.data.inputValues?.folder_path || result.folder_path;
        if (folderPath && fs.existsSync(folderPath)) {
          const allFiles = fs.readdirSync(folderPath, { withFileTypes: true })
            .filter(e => e.isFile())
            .map(e => path.join(folderPath, e.name));
          result.all_files = JSON.stringify(allFiles);
          result.folder_path = folderPath;
          // If no files explicitly selected, default selected_files to all files
          let sel = [];
          try { sel = JSON.parse(result.selected_files || '[]'); } catch {}
          if (!Array.isArray(sel) || sel.length === 0) {
            result.selected_files = result.all_files;
          }
        }
        event.sender.send("pipeline:log", { nodeId: node.id, message: `↳ ${Object.keys(result).join(", ")}`, type: "stdout" });
      } else {
        result = await runNode(def, inputs, msg => {
          event.sender.send("pipeline:log", { nodeId: node.id, message: msg, type: "stdout" });
        });
      }
      outputs[node.id] = result;
      event.sender.send("pipeline:log", { nodeId: node.id, message: `✓ ${def.name} completed`, type: "success" });
    } catch (err) {
      event.sender.send("pipeline:log", { nodeId: node.id, message: `✗ ${def.name} failed: ${err.message}`, type: "error" });
      return { success: false, error: err.message };
    }
  }
  return { success: true, outputs };
});

function runNode(def, inputs, onLog) {
  return new Promise((resolve, reject) => {
    const [cmd, ...args] = def.run.cmd.split(" ");
    const env = { ...process.env };
    for (const [key, value] of Object.entries(inputs)) {
      env[`MODES_INPUT_${key.toUpperCase()}`] = String(value ?? "");
    }
    const child = spawn(cmd, args, { cwd: def._path, env, shell: true });
    let stdout = "";
    child.stdout.on("data", d => { stdout += d; onLog(d.toString().trim()); });
    child.stderr.on("data", d => { onLog(`[stderr] ${d.toString().trim()}`); });
    child.on("close", code => {
      if (code !== 0) return reject(new Error(`Exited with code ${code}`));
      try { resolve(JSON.parse(stdout.trim())); } catch { resolve({ output: stdout.trim() }); }
    });
    child.on("error", reject);
  });
}

function topologicalSort(nodes, edges) {
  const inDegree = Object.fromEntries(nodes.map(n => [n.id, 0]));
  const adj = Object.fromEntries(nodes.map(n => [n.id, []]));
  for (const e of edges) { adj[e.source].push(e.target); inDegree[e.target]++; }
  const queue = nodes.filter(n => inDegree[n.id] === 0);
  const result = [];
  while (queue.length) {
    const node = queue.shift();
    result.push(node);
    for (const nid of adj[node.id]) {
      if (--inDegree[nid] === 0) queue.push(nodes.find(n => n.id === nid));
    }
  }
  return result;
}

// --- App lifecycle ---

app.whenReady().then(createWindow);
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
