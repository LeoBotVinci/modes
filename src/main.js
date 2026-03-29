import { app, BrowserWindow, ipcMain, dialog } from "electron";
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

    event.sender.send("pipeline:log", { nodeId: node.id, message: `▶ Running: ${def.name} | inputs: ${JSON.stringify(Object.keys(inputs))}`, type: "info" });
    try {
      let result;
      if (!def.run || !def.run.cmd) {
        // Data-source node (e.g., folder) — build outputs from inputValues
        result = { ...node.data.inputValues, ...inputs };
        // For folder nodes: generate all_files by listing the folder
        const folderPath = result.folder_path;
        if (folderPath && fs.existsSync(folderPath)) {
          const allFiles = fs.readdirSync(folderPath, { withFileTypes: true })
            .filter(e => e.isFile())
            .map(e => path.join(folderPath, e.name));
          result.all_files = JSON.stringify(allFiles);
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
