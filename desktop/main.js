const { app, BrowserWindow, protocol, net, ipcMain, Menu, shell } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
// laptops with two graphics chips give apps the slow power-saving one unless asked: Paytak asks for the fast one,
// and a graphics driver on Chromium's blocklist must not drop the game to slow software drawing
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
let win;
function create() {
  win = new BrowserWindow({ width: 1366, height: 800, minWidth: 900, minHeight: 540, backgroundColor: '#9fd3f5', title: 'Paytak', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
  Menu.setApplicationMenu(null);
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
