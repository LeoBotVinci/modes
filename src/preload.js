const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("modesAPI", {
  registry: {
    list: () => ipcRenderer.invoke("registry:list"),
    add: () => ipcRenderer.invoke("registry:add"),
    remove: (id) => ipcRenderer.invoke("registry:remove", id),
  },
  dialog: {
    openPath: (opts) => ipcRenderer.invoke("dialog:openPath", opts),
  },
  fs: {
    list: (folderPath) => ipcRenderer.invoke("fs:list", folderPath),
  },
  pipeline: {
    run: (data) => ipcRenderer.invoke("pipeline:run", data),
    save: (data, defaultName) => ipcRenderer.invoke("pipeline:save", { data, defaultName }),
    load: () => ipcRenderer.invoke("pipeline:load"),
    onLog: (cb) => ipcRenderer.on("pipeline:log", (_, data) => cb(data)),
    offLog: () => ipcRenderer.removeAllListeners("pipeline:log"),
  },
});
