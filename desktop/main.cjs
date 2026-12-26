'use strict';
/* eslint-disable @typescript-eslint/no-require-imports -- Synchronous CommonJS startup registers the scheme before app readiness. */

const {app, BrowserWindow, dialog, ipcMain, Menu, protocol, screen, session} = require('electron');
const {mkdirSync, writeFileSync} = require('node:fs');
const {writeFile} = require('node:fs/promises');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const {home, makeHandler} = require('./protocol.cjs');
const product = require('./product.json');
const files = require('./web-manifest.json');

const test = process.argv.includes('--daguan-self-test') &&
  /^[a-f0-9]{32}$/.test(process.env.DAGUAN_TEST_TOKEN || '');
const profile = test
  ? join(tmpdir(), 'DaguanyuanSmoke-' + process.env.DAGUAN_TEST_TOKEN)
  : join(app.getPath('appData'), product.name);
mkdirSync(profile, {recursive:true});
app.setName(product.name);
app.setPath('userData', profile);
app.setPath('sessionData', profile);
if (process.platform === 'win32') app.setAppUserModelId(product.id);
if (test && process.platform === 'darwin') app.setActivationPolicy('accessory');
app.enableSandbox();
app.commandLine.appendSwitch('lang', 'zh-CN');
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-component-update');
protocol.registerSchemesAsPrivileged([{
  scheme:'daguan', privileges:{standard:true, secure:true, supportFetchAPI:true, corsEnabled:true, stream:true},
}]);

let window;
let closing = false;
let flushed = false;
const issues = [];
const reads = {files:new Set(), requests:0, bytes:0};
const record = issue => {
  if (test && issues.length < 15) issues.push(String(issue).slice(0,250));
};

function fail(reason) {
  if (test) {
    writeFileSync(join(profile, 'result.json'), JSON.stringify({error:String(reason),issues}));
  } else {
    dialog.showErrorBox(product.title, '园景无法启动。请校验游戏文件完整性，或重新解压完整的试玩包。存档仍保存在本机。');
  }
  app.exit(1);
}

function configureSession() {
  const local = session.defaultSession;
  local.protocol.handle('daguan', makeHandler(join(__dirname, 'web'), files,
    (code,url) => record(code + ' ' + url),
    test ? (path,bytes) => {
      reads.files.add(path);
      reads.requests++;
      reads.bytes += bytes;
    } : undefined));
  local.webRequest.onBeforeRequest(({url}, done) => {
    const allow = url.startsWith(home) || url.startsWith('blob:' + home) || url.startsWith('data:');
    if (!allow) record('Blocked ' + url);
    done({cancel:!allow});
  });
  local.setPermissionRequestHandler((_wc, _permission, done) => done(false));
  local.setPermissionCheckHandler(() => false);
  local.on('will-download', event => event.preventDefault());
}

// Acknowledge the renderer's last synchronous save before flushing Chromium storage.
// Keep a deadline so a crashed or unresponsive tab cannot prevent the OS from closing us.
function beforeQuit(event) {
  if (flushed || !window || window.isDestroyed()) return;
  event.preventDefault();
  if (closing) return;
  closing = true;
  function finish() {
    clearTimeout(timeout);
    ipcMain.removeListener('garden:flushed', acknowledge);
    session.defaultSession.flushStorageData();
    flushed = true;
    app.quit();
  }
  const acknowledge = sender => { if (isGame(sender)) finish(); };
  const timeout = setTimeout(finish, 1200);
  ipcMain.on('garden:flushed', acknowledge);
  if (!window.webContents.isCrashed()) window.webContents.send('garden:before-quit');
}

function isGame(event) {
  const frame = event.senderFrame;
  return !window.isDestroyed() && frame && frame === window.webContents.mainFrame &&
    event.sender === window.webContents && frame.url.split('#')[0] === home;
}

function changeFullscreen(enabled) {
  if (enabled === window.isFullScreen()) return enabled;
  return new Promise(resolve => {
    const name = enabled ? 'enter-full-screen' : 'leave-full-screen';
    const finish = () => {
      clearTimeout(timeout);
      window.removeListener(name,finish);
      resolve(!window.isDestroyed() && window.isFullScreen());
    };
    const timeout = setTimeout(finish,1800);
    window.once(name,finish);
    window.setFullScreen(enabled);
  });
}

// No paths or image bytes are accepted from the renderer. Capture just the
// game window before opening the native dialog. Normal saves need a user path.
let capturing = false;
async function savePicture(wc) {
  if (capturing || closing || wc.isDestroyed()) return 'cancelled';
  capturing = true;
  try {
    const image = await wc.capturePage();
    if (image.isEmpty()) return 'failed';
    const label = '大观园-' + new Date().toISOString().replace(/[:.]/g,'-') + '.png';
    const {canceled,filePath} = test
      ? {canceled:false,filePath:join(profile,'export.png')}
      : await dialog.showSaveDialog(window,{
        title:'留存游戏画面',defaultPath:join(app.getPath('pictures'),label),
        filters:[{name:'PNG 图片',extensions:['png']}],properties:['createDirectory','showOverwriteConfirmation'],
      });
    if (canceled || !filePath) return 'cancelled';
    if (!/\.png$/i.test(filePath)) return 'extension';
    await writeFile(filePath,image.toPNG());
    return 'saved';
  } catch {
    return 'failed';
  } finally {
    capturing = false;
  }
}

function controls(wc) {
  ipcMain.handle('garden:picture', event => isGame(event) ? savePicture(wc) : 'failed');
  ipcMain.handle('garden:fullscreen', event => isGame(event) && window.isFullScreen());
  ipcMain.handle('garden:set-fullscreen', (event, value) => {
    if (isGame(event) && typeof value === 'boolean') return changeFullscreen(value);
    return false;
  });
  ipcMain.handle('garden:mute', event => {
    if (!isGame(event)) return false;
    wc.setAudioMuted(!wc.isAudioMuted());
    return wc.isAudioMuted();
  });
  ipcMain.on('garden:quit', event => { if (isGame(event)) app.quit(); });
  window.on('enter-full-screen', () => wc.send('garden:fullscreen-change', true));
  window.on('leave-full-screen', () => wc.send('garden:fullscreen-change', false));
  wc.on('before-input-event', (event,input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      event.preventDefault();
      if (!input.isAutoRepeat) changeFullscreen(!window.isFullScreen());
    }
  });
  window.on('close', beforeQuit);
  app.on('before-quit', beforeQuit);
  window.on('query-session-end', () => session.defaultSession.flushStorageData());
}

function menu() {
  if (process.platform !== 'darwin') return Menu.setApplicationMenu(null);
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {label:product.title, submenu:[
      {role:'hide', label:'隐藏游戏'}, {role:'unhide', label:'显示全部'},
      {type:'separator'}, {role:'quit', label:'退出试玩版'},
    ]},
    {label:'窗口', submenu:[
      {role:'minimize', label:'最小化'}, {role:'togglefullscreen', label:'切换全屏'},
      {role:'close', label:'关闭窗口'},
    ]},
  ]));
}

async function start() {
  configureSession();
  menu();
  const {width,height} = screen.getPrimaryDisplay().workAreaSize;
  const scale = test ? 1 : Math.min(1.25, (width - 30) / 1280, (height - 60) / 720);
  window = new BrowserWindow({
    title:product.title, show:false, backgroundColor:'#182b33',
    width:Math.round(1280 * scale), height:Math.round(720 * scale),
    minWidth:Math.min(900, width), minHeight:Math.min(520, height),
    useContentSize:true, autoHideMenuBar:true,
    webPreferences:{
      preload:join(__dirname, 'preload.cjs'),
      additionalArguments:['--garden-version=' + product.version],
      nodeIntegration:false, nodeIntegrationInWorker:false, contextIsolation:true,
      sandbox:true, webSecurity:true, devTools:false, webviewTag:false, spellcheck:false,
      navigateOnDragDrop:false, backgroundThrottling:!test,
    },
  });
  const wc = window.webContents;
  wc.setWindowOpenHandler(() => ({action:'deny'}));
  wc.on('will-attach-webview', event => event.preventDefault());
  wc.on('will-navigate', event => event.preventDefault());
  wc.on('will-redirect', event => event.preventDefault());
  wc.on('page-title-updated', event => event.preventDefault());
  wc.on('render-process-gone', async (_event, details) => {
    if (closing) return;
    if (test) return fail(details.reason);
    const {response} = await dialog.showMessageBox(window,{
      type:'warning', title:product.title, buttons:['重新入园','退出'], cancelId:1,
      message:'园景意外中断，是否从已保存的进度重新入园？',
    });
    if (response === 0) wc.reload();
    else app.quit();
  });
  controls(wc);
  if (test) {
    wc.on('console-message', (_event, details) => {
      if (details.level === 'error') record(details.message);
    });
  } else {
    window.once('ready-to-show', () => window.show());
  }
  await window.loadURL(home);
  if (test) {
    await require('./self-test.cjs')(wc, profile, issues, reads, process.argv.includes('--resume'));
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!window || window.isDestroyed() || test) return;
    if (window.isMinimized()) window.restore();
    window.show();
    window.focus();
  });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(start).catch(fail);
}
