const { app, BrowserWindow, protocol, net, Menu, ipcMain } = require('electron');
const path = require('path'), { pathToFileURL } = require('url');
const DIST = path.join(__dirname, '..', 'dist');
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('disable-features', 'WebRtcHideLocalIpsWithMdns'); // no duelo, dois PCs da mesma casa se encontram pelo endereço local
protocol.registerSchemesAsPrivileged([{ scheme: 'jogo', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
app.whenReady().then(() => {
  protocol.handle('jogo', req => {
    const f = path.normalize(path.join(DIST, decodeURIComponent(new URL(req.url).pathname)));
    if (!f.startsWith(DIST + path.sep)) return new Response('', { status: 404 });
    return net.fetch(pathToFileURL(f).toString());
  });
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({ width: 1280, height: 800, fullscreen: !process.argv.includes('--janela'), backgroundColor: '#7fd0f5', title: 'AeroSplash', autoHideMenuBar: true, webPreferences: { preload: path.join(__dirname, 'preload.cjs'), autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: false, contextIsolation: true, sandbox: true } });
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  ipcMain.on('prende', () => win.webContents.executeJavaScript('window.prendeMouse?.()', true)); // true: conta como um clique da pessoa
  ipcMain.on('cheia', (e, on) => win.setFullScreen(!!on));
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.loadURL('jogo://app/index.html');
});
app.on('window-all-closed', () => app.quit());
