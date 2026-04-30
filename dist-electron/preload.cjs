"use strict";

// electron/preload.ts
var import_electron = require("electron");
import_electron.contextBridge.exposeInMainWorld("electronAPI", {
  openOverlay: () => import_electron.ipcRenderer.invoke("overlay:open"),
  closeOverlay: () => {
    import_electron.ipcRenderer.send("overlay:close");
  },
  quit: () => {
    import_electron.ipcRenderer.send("app:quit");
  },
  openPreferences: () => {
    import_electron.ipcRenderer.send("prefs:open");
  },
  getSettings: () => import_electron.ipcRenderer.invoke("settings:get"),
  setSettings: (partial) => import_electron.ipcRenderer.invoke("settings:set", partial),
  getPlatform: () => import_electron.ipcRenderer.invoke("app:getPlatform"),
  onOverlayAction: (handler) => {
    const listener = (_e, payload) => {
      handler(payload);
    };
    import_electron.ipcRenderer.on("overlay:action", listener);
    return () => {
      import_electron.ipcRenderer.removeListener("overlay:action", listener);
    };
  },
  createBlurRegion: (rect) => import_electron.ipcRenderer.invoke("blurRegion:create", rect),
  updateBlurRegion: (payload) => import_electron.ipcRenderer.invoke("blurRegion:update", payload),
  deleteBlurRegion: (id) => import_electron.ipcRenderer.invoke("blurRegion:delete", { id }),
  listBlurRegions: () => import_electron.ipcRenderer.invoke("blurRegion:list"),
  clearBlurRegions: () => import_electron.ipcRenderer.invoke("blurRegion:clearAll"),
  undoBlurRegion: () => import_electron.ipcRenderer.invoke("blurRegion:undoLast"),
  setOverlayMouseMode: (mode) => import_electron.ipcRenderer.invoke("overlay:setMouseMode", { mode }),
  setBlurVisible: (visible) => import_electron.ipcRenderer.invoke("blurRegion:setVisible", { visible }),
  showEditor: () => import_electron.ipcRenderer.invoke("editor:show"),
  onBlurRegionUpdate: (handler) => {
    const listener = (_e, payload) => {
      handler(payload);
    };
    import_electron.ipcRenderer.on("blurRegion:update", listener);
    return () => import_electron.ipcRenderer.removeListener("blurRegion:update", listener);
  },
  closeCurrentWindow: () => {
    import_electron.ipcRenderer.send("win:closeCurrent");
  },
  setOverlayTool: (tool) => import_electron.ipcRenderer.invoke("overlay:setTool", { tool }),
  setOverlayMouseIgnoring: (ignore) => import_electron.ipcRenderer.invoke("overlay:setMouseIgnoring", ignore)
});
//# sourceMappingURL=preload.cjs.map