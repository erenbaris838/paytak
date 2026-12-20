const { app, BrowserWindow, protocol, net, ipcMain, Menu, shell } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
const fs = require('fs');
// the window remembers whether you left it in full screen (it starts in full screen the first time: a game draws most
// smoothly there, without the desktop compositor in between)
const statePath = () => path.join(app.getPath('userData'), 'window.json');
function loadState() { try { return JSON.parse(fs.readFileSync(statePath(), 'utf8')) || {}; } catch (e) { return {}; } }
function saveState(o) { try { fs.writeFileSync(statePath(), JSON.stringify(Object.assign(loadState(), o))); } catch (e) {} }
// laptops with two graphics chips give apps the slow power-saving one unless asked: Paytak asks for the fast one,
// and a graphics driver on Chromium's blocklist must not drop the game to slow software drawing
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
let win;
function create() {
  const st = loadState();
  win = new BrowserWindow({ width: 1366, height: 800, minWidth: 900, minHeight: 540, backgroundColor: '#9fd3f5', title: 'Paytak', autoHideMenuBar: true, fullscreen: st.fullscreen !== false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
  Menu.setApplicationMenu(null);
  win.on('enter-full-screen', () => saveState({ fullscreen: true }));
  win.on('leave-full-screen', () => saveState({ fullscreen: false }));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^(https?|ms-windows-store):/.test(url)) { shell.openExternal(url); return { action: 'deny' }; } return { action: 'allow' }; });
  win.loadURL('app://paytak/index.html');
}
app.whenReady().then(() => {
  const root = path.join(__dirname, 'web');
  protocol.handle('app', req => {
    const u = new URL(req.url);
    let p = decodeURIComponent(u.pathname); if (p === '/' || !p) p = '/index.html';
    const file = path.normalize(path.join(root, p));
    if (!file.startsWith(root)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  ipcMain.on('fullscreen', () => { if (win) win.setFullScreen(!win.isFullScreen()); });
  ipcMain.on('quit', () => app.quit());
  create();
});
app.on('window-all-closed', () => app.quit());
