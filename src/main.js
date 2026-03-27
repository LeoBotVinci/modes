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
  return loadRegistry().map(entry => {
    try {
      const manifest = JSON.parse(fs.readFileSync(path.join(entry.path, "node.json"), "utf8"));
      return { ...manifest, _path: entry.path };
    } catch { return null; }
  }).filter(Boolean);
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

ipcMain.handle("pipeline:save", async (_, { data, defaultName }) => {
  const result = await dialog.showSaveDialog({
    title: "Save Pipeline",
    defaultPath: `${defaultName}.modes.json`,
    filters: [{ name: "Modes Pipeline", extensions: ["modes.json"] }],
  });
  if (result.canceled || !result.filePath) return { success: false };
  fs.writeFileSync(result.filePath, JSON.stringify(data, null, 2));
  return { success: true };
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
  for (const node of sorted) {
    const def = nodeDefinitions.find(d => d.id === node.data.definitionId);
    if (!def) continue;
    const inputs = {};
    for (const input of (def.inputs || [])) {
      const edge = edges.find(e => e.target === node.id && e.targetHandle === input.id);
      inputs[input.id] = edge
        ? ((outputs[edge.source] || {})[edge.sourceHandle] ?? "")
        : (node.data.inputValues?.[input.id] ?? "");
    }
    event.sender.send("pipeline:log", { nodeId: node.id, message: `▶ Running: ${def.name}`, type: "info" });
    try {
      const result = await runNode(def, inputs, msg => {
        event.sender.send("pipeline:log", { nodeId: node.id, message: msg, type: "stdout" });
      });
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
