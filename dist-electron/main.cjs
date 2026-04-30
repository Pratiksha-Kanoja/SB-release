"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// electron/main.ts
var import_electron2 = require("electron");
var import_node_path2 = __toESM(require("path"), 1);

// electron/settings-store.ts
var import_electron = require("electron");
var import_node_fs = require("fs");
var import_node_path = __toESM(require("path"), 1);
var defaultSettings = {
  defaultBlurIntensity: 6,
  shortcutStartBlur: "CommandOrControl+B",
  shortcutClearAll: "Control+K"
};
function settingsPath() {
  return import_node_path.default.join(import_electron.app.getPath("userData"), "settings.json");
}
async function readSettings() {
  try {
    const raw = await import_node_fs.promises.readFile(settingsPath(), "utf8");
    const parsed = JSON.parse(raw);
    return { ...defaultSettings, ...parsed };
  } catch {
    return { ...defaultSettings };
  }
}
async function writeSettings(partial) {
  const next = { ...await readSettings(), ...partial };
  await import_node_fs.promises.mkdir(import_node_path.default.dirname(settingsPath()), { recursive: true });
  await import_node_fs.promises.writeFile(settingsPath(), JSON.stringify(next, null, 2), "utf8");
  return next;
}

// electron/main.ts
var isDev = !import_electron2.app.isPackaged;
var devServerOrigin = `http://127.0.0.1:${process.env.VITE_DEV_PORT || "5173"}`;
var mainWindow = null;
var overlayWindows = /* @__PURE__ */ new Map();
var preferencesWindow = null;
var overlayMouseMode = "edit";
var overlayTool = "blur";
var tray = null;
var blurRegions = /* @__PURE__ */ new Map();
var blurRegionOrder = [];
var blurVisible = true;
var baseWebPreferences = {
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
  /** Vite dev server + HMR often need this in Electron; production keeps security on. */
  webSecurity: !isDev
};
function preloadPath() {
  return import_node_path2.default.join(import_electron2.app.getAppPath(), "dist-electron", "preload.cjs");
}
function rendererIndexPath() {
  return import_node_path2.default.join(import_electron2.app.getAppPath(), "dist", "renderer", "index.html");
}
function devLoadErrorHtml(port) {
  return `<!doctype html><html><head><meta charset="utf-8"/><title>ScreenBlur</title>
  <style>body{font-family:system-ui;margin:40px;background:#1a1a1a;color:#eee;line-height:1.6}
  code{background:#333;padding:2px 6px;border-radius:4px}</style></head><body>
  <h1>Could not load the app UI</h1>
  <p>The dev server at <code>http://127.0.0.1:${port}</code> did not respond.</p>
  <p><strong>Fix:</strong> from the project folder run <code>npm run dev</code> so Vite starts, or if port <code>${port}</code> is busy use:</p>
  <p><code>VITE_DEV_PORT=5174 npm run dev</code></p>
  <p>Then use <strong>Window \u2192 Reload</strong> or restart the app.</p>
  </body></html>`;
}
async function startBlurSession() {
  for (const d of import_electron2.screen.getAllDisplays()) {
    ensureOverlayWindowForDisplay(d.id, d.bounds);
  }
}
async function openEditorSession() {
  await startBlurSession();
  overlayMouseMode = "edit";
  applyOverlayMouseModeToEditors();
  broadcastOverlayAction({ type: "tool", tool: overlayTool });
  for (const w of overlayWindows.values()) {
    if (!w.isDestroyed()) w.show();
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.hide();
  }
}
function setBlurVisible(visible) {
  blurVisible = visible;
  for (const r of blurRegions.values()) {
    if (!r.win.isDestroyed()) {
      if (visible) r.win.showInactive();
      else r.win.hide();
    }
  }
  updateTrayMenu();
}
function applyOverlayMouseModeToEditors() {
  const locked = overlayMouseMode === "locked";
  for (const w of overlayWindows.values()) {
    if (w.isDestroyed()) continue;
    w.setIgnoreMouseEvents(locked, { forward: true });
    w.setFocusable(!locked);
    w.webContents.send("overlay:action", { type: "mouseMode", mode: overlayMouseMode });
    if (locked) w.blur();
    else w.show();
  }
  updateTrayMenu();
}
function broadcastOverlayAction(payload) {
  for (const w of overlayWindows.values()) {
    if (!w.isDestroyed()) {
      w.webContents.send("overlay:action", payload);
    }
  }
}
function isOverlayEditorWindow(win) {
  if (!win || win.isDestroyed()) {
    return false;
  }
  for (const w of overlayWindows.values()) {
    if (w === win) {
      return true;
    }
  }
  return false;
}
function registerGlobalShortcuts() {
  import_electron2.globalShortcut.unregisterAll();
  void readSettings().then((s) => {
    const reg = (accelerator, fn) => {
      if (!accelerator) {
        return;
      }
      try {
        if (import_electron2.globalShortcut.register(accelerator, fn)) {
          return;
        }
      } catch {
      }
      console.warn("[ScreenBlur] Could not register shortcut:", accelerator);
    };
    reg(s.shortcutStartBlur, () => {
      void openEditorSession().catch((e) => console.error(e));
    });
    reg(s.shortcutClearAll, () => {
      for (const r of blurRegions.values()) {
        if (!r.win.isDestroyed()) r.win.close();
      }
      blurRegions.clear();
      for (const w of overlayWindows.values()) {
        if (!w.isDestroyed()) w.webContents.send("overlay:action", { type: "clear" });
      }
    });
    reg("CommandOrControl+Shift+X", () => {
      for (const w of overlayWindows.values()) {
        if (!w.isDestroyed()) w.hide();
      }
    });
    reg("CommandOrControl+Shift+L", () => {
      overlayMouseMode = overlayMouseMode === "edit" ? "locked" : "edit";
      applyOverlayMouseModeToEditors();
    });
    reg("CommandOrControl+Shift+B", () => {
      setBlurVisible(!blurVisible);
    });
  });
}
function createMainWindow() {
  mainWindow = new import_electron2.BrowserWindow({
    width: 440,
    height: 320,
    show: true,
    title: "ScreenBlur",
    backgroundColor: "#0b0b0b",
    webPreferences: {
      ...baseWebPreferences,
      preload: preloadPath()
    }
  });
  if (isDev) {
    void mainWindow.loadURL(`${devServerOrigin}/`);
  } else {
    void mainWindow.loadFile(rendererIndexPath());
  }
  mainWindow.webContents.on("did-fail-load", (_e, _code, _desc, validatedURL, isMainFrame) => {
    if (!isMainFrame || !mainWindow || mainWindow.isDestroyed()) {
      return;
    }
    if (isDev && validatedURL.startsWith(devServerOrigin)) {
      const port = process.env.VITE_DEV_PORT || "5173";
      void mainWindow.loadURL(
        "data:text/html;charset=utf-8," + encodeURIComponent(devLoadErrorHtml(port))
      );
    }
  });
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}
function createBlurRegionWindow(args) {
  const base = {
    x: args.x,
    y: args.y,
    width: args.w,
    height: args.h,
    frame: false,
    show: false,
    transparent: true,
    backgroundColor: "#00000000",
    alwaysOnTop: true,
    skipTaskbar: true,
    autoHideMenuBar: true,
    resizable: false,
    movable: false,
    fullscreenable: false,
    focusable: false,
    hasShadow: false,
    webPreferences: {
      ...baseWebPreferences,
      preload: preloadPath()
    }
  };
  const platformOpts = args.kind === "highlight" ? {} : process.platform === "darwin" ? {
    vibrancy: "under-window",
    visualEffectState: "active"
  } : process.platform === "win32" ? { backgroundMaterial: "acrylic" } : {};
  const win = new import_electron2.BrowserWindow({ ...base, ...platformOpts });
  win.setAlwaysOnTop(true, "screen-saver");
  win.setIgnoreMouseEvents(true, { forward: true });
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  const query = {
    region: "1",
    id: args.id,
    strength: String(args.strength),
    kind: args.kind,
    display: String(args.displayId)
  };
  if (isDev) {
    const qs = new URLSearchParams(query).toString();
    void win.loadURL(`${devServerOrigin}/?${qs}`);
  } else {
    void win.loadFile(rendererIndexPath(), { query });
  }
  win.webContents.once("did-finish-load", () => {
    if (blurVisible) {
      win.showInactive();
    }
  });
  win.on("closed", () => {
    blurRegions.delete(args.id);
  });
  return win;
}
function ensureOverlayWindowForDisplay(displayId, bounds) {
  const existing = overlayWindows.get(displayId);
  if (existing && !existing.isDestroyed()) {
    if (isDev) {
      void existing.loadURL(`${devServerOrigin}/?overlay=1&display=${encodeURIComponent(String(displayId))}`);
    } else {
      void existing.loadFile(rendererIndexPath(), {
        query: { overlay: "1", display: String(displayId) }
      });
    }
    existing.webContents.once("did-finish-load", () => {
      existing.webContents.send("overlay:action", { type: "tool", tool: overlayTool });
      existing.webContents.send("overlay:action", { type: "mouseMode", mode: overlayMouseMode });
      existing.show();
    });
    return;
  }
  const w = new import_electron2.BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    frame: false,
    show: false,
    transparent: true,
    backgroundColor: "#00000000",
    alwaysOnTop: true,
    skipTaskbar: true,
    autoHideMenuBar: true,
    resizable: false,
    movable: false,
    fullscreenable: false,
    focusable: overlayMouseMode !== "locked",
    webPreferences: {
      ...baseWebPreferences,
      preload: preloadPath()
    }
  });
  w.setAlwaysOnTop(true, "screen-saver");
  w.setIgnoreMouseEvents(overlayMouseMode === "locked", { forward: true });
  if (isDev) {
    void w.loadURL(`${devServerOrigin}/?overlay=1&display=${encodeURIComponent(String(displayId))}`);
  } else {
    void w.loadFile(rendererIndexPath(), { query: { overlay: "1", display: String(displayId) } });
  }
  w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  w.webContents.once("did-finish-load", () => {
    w.webContents.send("overlay:action", { type: "tool", tool: overlayTool });
    w.webContents.send("overlay:action", { type: "mouseMode", mode: overlayMouseMode });
    w.show();
  });
  w.on("closed", () => {
    overlayWindows.delete(displayId);
  });
  overlayWindows.set(displayId, w);
}
function ensureTray() {
  if (tray) {
    return;
  }
  const icon = import_electron2.nativeImage.createFromDataURL(
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMB/6X9gZ0AAAAASUVORK5CYII="
  );
  tray = new import_electron2.Tray(icon);
  tray.setToolTip("ScreenBlur");
  tray.on("click", () => {
    void openEditorSession().catch((e) => console.error(e));
  });
  updateTrayMenu();
}
function updateTrayMenu() {
  if (!tray) return;
  const template = [
    {
      label: "Open editor",
      click: () => {
        void openEditorSession().catch((e) => console.error(e));
      }
    },
    {
      label: blurVisible ? "Hide blur" : "Show blur",
      click: () => setBlurVisible(!blurVisible)
    },
    {
      label: overlayMouseMode === "locked" ? "Unlock editor" : "Lock (click-through)",
      click: () => {
        overlayMouseMode = overlayMouseMode === "edit" ? "locked" : "edit";
        applyOverlayMouseModeToEditors();
      }
    },
    { type: "separator" },
    {
      label: "Preferences\u2026",
      click: () => createPreferencesWindow()
    },
    { type: "separator" },
    {
      label: "Quit",
      click: () => import_electron2.app.quit()
    }
  ];
  tray.setContextMenu(import_electron2.Menu.buildFromTemplate(template));
}
function createPreferencesWindow() {
  if (preferencesWindow && !preferencesWindow.isDestroyed()) {
    preferencesWindow.focus();
    return;
  }
  preferencesWindow = new import_electron2.BrowserWindow({
    width: 460,
    height: 420,
    minWidth: 400,
    minHeight: 360,
    title: "Preferences",
    backgroundColor: "#ececec",
    show: true,
    webPreferences: {
      ...baseWebPreferences,
      preload: preloadPath()
    }
  });
  if (isDev) {
    void preferencesWindow.loadURL(`${devServerOrigin}/?prefs=1`);
  } else {
    void preferencesWindow.loadFile(rendererIndexPath(), { query: { prefs: "1" } });
  }
  preferencesWindow.on("closed", () => {
    preferencesWindow = null;
  });
}
function buildAppMenu() {
  const isMac = process.platform === "darwin";
  const template = [];
  if (isMac) {
    template.push({
      label: import_electron2.app.name,
      submenu: [
        { role: "about" },
        { type: "separator" },
        {
          label: "Preferences\u2026",
          accelerator: "Command+,",
          click: () => createPreferencesWindow()
        },
        { type: "separator" },
        { role: "services" },
        { type: "separator" },
        { role: "hide" },
        { role: "hideOthers" },
        { role: "unhide" },
        { type: "separator" },
        { role: "quit" }
      ]
    });
  } else {
    template.push({
      label: "File",
      submenu: [
        {
          label: "Preferences",
          accelerator: "Control+,",
          click: () => createPreferencesWindow()
        },
        { type: "separator" },
        { role: "quit" }
      ]
    });
  }
  template.push({
    label: "Edit",
    submenu: [
      { role: "undo" },
      { role: "redo" },
      { type: "separator" },
      { role: "cut" },
      { role: "copy" },
      { role: "paste" }
    ]
  });
  template.push({
    label: "View",
    submenu: [{ role: "reload" }, { role: "forceReload" }, { type: "separator" }, { role: "toggleDevTools" }]
  });
  template.push({
    label: "Window",
    submenu: [{ role: "minimize" }, { role: "close" }]
  });
  const menu = import_electron2.Menu.buildFromTemplate(template);
  import_electron2.Menu.setApplicationMenu(menu);
}
import_electron2.app.whenReady().then(() => {
  buildAppMenu();
  createMainWindow();
  registerGlobalShortcuts();
  ensureTray();
});
import_electron2.app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    import_electron2.app.quit();
  }
});
import_electron2.app.on("activate", () => {
  if (import_electron2.BrowserWindow.getAllWindows().length === 0) {
    createMainWindow();
  }
});
import_electron2.ipcMain.handle("app:getPlatform", () => process.platform);
import_electron2.ipcMain.handle("settings:get", async () => readSettings());
import_electron2.ipcMain.handle("settings:set", async (_e, partial) => {
  const next = await writeSettings(partial);
  registerGlobalShortcuts();
  return next;
});
import_electron2.ipcMain.on("prefs:open", () => {
  createPreferencesWindow();
});
import_electron2.ipcMain.on("win:closeCurrent", (e) => {
  const w = import_electron2.BrowserWindow.fromWebContents(e.sender);
  w?.close();
});
import_electron2.ipcMain.handle("overlay:open", async () => {
  await openEditorSession();
});
import_electron2.ipcMain.on("overlay:close", () => {
  for (const w of overlayWindows.values()) {
    if (!w.isDestroyed()) {
      w.hide();
    }
  }
});
import_electron2.ipcMain.handle("editor:show", async () => {
  await openEditorSession();
});
import_electron2.ipcMain.handle("overlay:setMouseMode", async (_e, payload) => {
  const mode = payload?.mode;
  if (mode !== "edit" && mode !== "locked") return;
  overlayMouseMode = mode;
  applyOverlayMouseModeToEditors();
});
import_electron2.ipcMain.handle("overlay:setTool", async (_e, payload) => {
  const tool = payload?.tool;
  if (tool !== "blur" && tool !== "highlight") return;
  overlayTool = tool;
  broadcastOverlayAction({ type: "tool", tool });
});
import_electron2.ipcMain.handle("overlay:setMouseIgnoring", (e, ignore) => {
  if (typeof ignore !== "boolean") {
    return;
  }
  const w = import_electron2.BrowserWindow.fromWebContents(e.sender);
  if (!isOverlayEditorWindow(w)) {
    return;
  }
  w.setIgnoreMouseEvents(ignore, ignore ? { forward: true } : void 0);
});
import_electron2.ipcMain.handle(
  "blurRegion:create",
  async (e, payload) => {
    const senderWin = import_electron2.BrowserWindow.fromWebContents(e.sender);
    if (!senderWin) return;
    const display = import_electron2.screen.getDisplayMatching(senderWin.getBounds());
    const id = String(payload?.id || "");
    if (!id) return;
    const x = Math.max(0, Math.round(payload.x));
    const y = Math.max(0, Math.round(payload.y));
    const w = Math.max(16, Math.round(payload.w));
    const h = Math.max(16, Math.round(payload.h));
    const strength = Math.max(1, Math.min(64, Math.round(payload.strength ?? 8)));
    const kind = payload?.kind === "highlight" ? "highlight" : "blur";
    const absX = display.bounds.x + Math.min(display.bounds.width - 1, x);
    const absY = display.bounds.y + Math.min(display.bounds.height - 1, y);
    const absW = Math.min(display.bounds.width - (absX - display.bounds.x), w);
    const absH = Math.min(display.bounds.height - (absY - display.bounds.y), h);
    const existing = blurRegions.get(id);
    if (existing && !existing.win.isDestroyed()) {
      existing.win.setBounds({ x: absX, y: absY, width: absW, height: absH });
      existing.strength = strength;
      existing.kind = kind;
      existing.win.webContents.send("blurRegion:update", { strength, kind });
      return;
    }
    const win = createBlurRegionWindow({
      id,
      displayId: display.id,
      x: absX,
      y: absY,
      w: absW,
      h: absH,
      strength,
      kind
    });
    blurRegions.set(id, { id, displayId: display.id, x: absX, y: absY, w: absW, h: absH, strength, kind, win });
    blurRegionOrder.push(id);
    if (!blurVisible) {
      win.hide();
    }
  }
);
import_electron2.ipcMain.handle(
  "blurRegion:update",
  async (_e, payload) => {
    const id = String(payload?.id || "");
    const r = blurRegions.get(id);
    if (!r || r.win.isDestroyed()) return;
    const display = import_electron2.screen.getDisplayNearestPoint({ x: r.x, y: r.y });
    const bx = display.bounds.x + Math.max(0, Math.round(payload.x));
    const by = display.bounds.y + Math.max(0, Math.round(payload.y));
    const bw = Math.max(16, Math.round(payload.w));
    const bh = Math.max(16, Math.round(payload.h));
    const strength = Math.max(1, Math.min(64, Math.round(payload.strength ?? r.strength)));
    const kind = payload?.kind === "highlight" ? "highlight" : "blur";
    r.x = bx;
    r.y = by;
    r.w = bw;
    r.h = bh;
    r.strength = strength;
    r.kind = kind;
    r.win.setBounds({ x: bx, y: by, width: bw, height: bh });
    r.win.webContents.send("blurRegion:update", { strength, kind });
  }
);
import_electron2.ipcMain.handle("blurRegion:delete", async (_e, payload) => {
  const id = String(payload?.id || "");
  const r = blurRegions.get(id);
  if (!r) return;
  blurRegions.delete(id);
  const idx = blurRegionOrder.lastIndexOf(id);
  if (idx >= 0) blurRegionOrder.splice(idx, 1);
  if (!r.win.isDestroyed()) {
    r.win.close();
  }
});
import_electron2.ipcMain.handle("blurRegion:list", async () => {
  return [...blurRegions.values()].map((r) => {
    const d = import_electron2.screen.getDisplayNearestPoint({ x: r.x, y: r.y });
    return { id: r.id, x: r.x - d.bounds.x, y: r.y - d.bounds.y, w: r.w, h: r.h, strength: r.strength, kind: r.kind };
  });
});
import_electron2.ipcMain.handle("blurRegion:setVisible", async (_e, payload) => {
  setBlurVisible(Boolean(payload?.visible));
});
import_electron2.ipcMain.handle("blurRegion:clearAll", async () => {
  for (const r of blurRegions.values()) {
    if (!r.win.isDestroyed()) r.win.close();
  }
  blurRegions.clear();
  blurRegionOrder.length = 0;
  for (const w of overlayWindows.values()) {
    if (!w.isDestroyed()) w.webContents.send("overlay:action", { type: "clear" });
  }
});
import_electron2.ipcMain.handle("blurRegion:undoLast", async () => {
  const id = blurRegionOrder.pop();
  if (!id) return;
  const r = blurRegions.get(id);
  if (!r) return;
  blurRegions.delete(id);
  if (!r.win.isDestroyed()) r.win.close();
  for (const w of overlayWindows.values()) {
    if (!w.isDestroyed()) w.webContents.send("overlay:action", { type: "delete", id });
  }
});
import_electron2.ipcMain.on("app:quit", () => {
  import_electron2.app.quit();
});
//# sourceMappingURL=main.cjs.map