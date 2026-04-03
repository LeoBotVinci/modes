# Modes — Desktop Node Editor

A desktop node-editor app (like ComfyUI) built with **Electron Forge + React + ReactFlow**, where custom programs are plugged in as visual nodes connected into pipelines.

## Quick Start
```bash
npm install
npm start
```

## Architecture
- **Electron Forge + Vite** — main process (`src/main.js`), preload (`src/preload.js`), renderer (React)
- **ReactFlow** canvas with custom node renderers in `src/canvas/`
- **Node definitions** live in `nodes/<node-id>/node.json` — auto-discovered at startup
- **Pipeline engine** in `src/main.js` — topological sort, runs nodes as child processes via `spawn`
- **State management** via Zustand store (`src/store/useAppStore.js`)

## Current Nodes
| Node | Type | Description |
|------|------|-------------|
| 📂 Folder | Data source | Browse folders, select files, outputs `selected_files` / `all_files` |
| 📋 Copy Files | Action | Copies files to destination folder |
| 📦 Move Files | Action | Moves files to destination folder |
| ✏️ Rename Files | Action | Rename with numbering, prefix, suffix, find/replace, case change |
| 🌐 Open URL | Action | Puppeteer — opens Chrome, clicks by coordinates or CSS selector, has 🎯 element picker |
| ⏱️ Wait Timer | Action | Pauses pipeline for N seconds |
| 📸 Screenshot | Action | Select screen area, captures and saves PNG to folder |
| 🏁 End | Terminal | Visual pipeline terminator — marks end of flow |

## Key Features
- Drag & drop or double-click to add nodes from sidebar
- Smart node insertion (shifts existing nodes to make room)
- Ctrl+D to duplicate selected node with settings
- +/- to zoom, 0 to fit all nodes
- Right-click edge to delete connection
- Destination folder auto-injection from downstream Folder nodes
- Folder nodes auto-refresh file lists after pipeline run
- Saved workflows panel (right side) — save, open, run, delete `.modes.json` files
- Element picker (🎯) for CSS selectors — opens page, hover to highlight, click to capture

## Pipeline Engine
- Nodes execute in topological order
- Data-source nodes (no `run.cmd`) pass `inputValues` as outputs
- Action nodes run as child processes with `MODES_INPUT_<KEY>` env vars
- Destination auto-injected from downstream Folder nodes
- Extra `inputValues` (e.g. `rename_options`, `url_options`) auto-injected as env vars
- If no files selected in a Folder node, defaults to all files

## File Structure
```
src/main.js              — IPC handlers, pipeline engine, node registry
src/preload.js           — Context bridge (modesAPI)
src/canvas/Canvas.jsx    — ReactFlow setup, node types, keyboard shortcuts
src/canvas/*Renderer.jsx — Custom node UI components
src/store/useAppStore.js — Zustand state (nodes, edges, workflows)
src/index.css            — All styles
nodes/*/node.json        — Node definitions (auto-discovered)
nodes/*/index.js         — Node scripts (run as child processes)
```

## Git Author
Commits use: `Mike <mike@modes.app>`

## Known Considerations
- `app.getAppPath()` returns `.vite/build/` in dev — walk up to project root for `nodes/` discovery
- Puppeteer, screenshot-desktop, sharp externalized in `vite.main.config.mjs`
- Node scripts need `{ "type": "module" }` in their own `package.json` for ESM
- `.vite` cache can get stale — delete before restart for reliable builds
