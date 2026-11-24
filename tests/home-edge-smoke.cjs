'use strict';

// Use an isolated profile and a real fullscreen fixture; no installed service is launched.

if (!process.versions.electron) {
  const {spawn} = require('node:child_process');
  const env = {...process.env}; delete env.ELECTRON_RUN_AS_NODE;
  const child = spawn(require('electron'), [__filename], {env, stdio: 'inherit', windowsHide: true});
  child.on('exit', code => {process.exitCode = code === 0 ? 0 : 1;});
  child.on('error', error => {console.error(error); process.exitCode = 1;});
} else {
  const {app, BrowserWindow, ipcMain, screen, desktopCapturer} = require('electron');
  const path = require('node:path'), fs = require('node:fs/promises'), assert = require('node:assert/strict');
  const {attachEdgeReveal, buttonBounds} = require('../electron/home-button.cjs');
  const output = path.resolve(__dirname, '../.drm-tools/home-edge-verification');
  app.setPath('userData', path.join(output, 'profile'));
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  const deadline = setTimeout(() => app.exit(1), 30000);
  app.whenReady().then(async () => {
    await fs.mkdir(output, {recursive: true});
    const display = screen.getPrimaryDisplay();
    const fixture = new BrowserWindow({fullscreen: true, backgroundColor: '#2255aa', webPreferences: {sandbox: true}});
    await fixture.loadURL('data:text/html,<body style="background:%232255aa">Fullscreen overlay verification</body>');
    await delay(500);
    assert.equal(fixture.isFullScreen(), true);
    const bounds = buttonBounds(display.bounds, {edge: 'right', offset: 50});
    const overlay = new BrowserWindow({...bounds, show: false, frame: false, transparent: true, focusable: false, hasShadow: false, skipTaskbar: true, resizable: false, webPreferences: {preload: path.resolve(__dirname, '../electron/home-button-preload.cjs'), contextIsolation: true, sandbox: true}});
    let point = {x: bounds.x - 200, y: bounds.y};
    let returned = false;
    ipcMain.handle('home-button:hover', (event, expanded) => {if (event.sender === overlay.webContents) overlay.edgeShape(expanded);});
    ipcMain.handle('shortcut:home', () => {returned = true; overlay.hide();});
    attachEdgeReveal(overlay, {getCursorScreenPoint: () => point}, bounds, 'right');
    await overlay.loadFile(path.resolve(__dirname, '../electron/home-button.html'), {query: {edge: 'right'}});
    await delay(300);
    assert.equal(await overlay.webContents.executeJavaScript('getComputedStyle(document.querySelector("button")).visibility'), 'hidden');
    const hidden = await overlay.webContents.capturePage();
    // Fully transparent pixels where the old visible tab used to be.
    const image = hidden.toBitmap(), size = hidden.getSize();
    for (let y = 4; y < size.height - 4; y++) {
      for (let x = size.width - 20; x < size.width - 8; x++) assert.equal(image[(y * size.width + x) * 4 + 3], 0);
    }
    await fs.writeFile(path.join(output, 'hidden.png'), hidden.toPNG());

    // Activate using the native cursor watcher while the fullscreen fixture is in front.

    fixture.moveTop();
    point = {x: bounds.x + bounds.width - 1, y: bounds.y + 24};
    await delay(400);
    assert.equal(await overlay.webContents.executeJavaScript('document.querySelector("button").classList.contains("expanded")'), true);
    assert.equal(BrowserWindow.getFocusedWindow(), fixture, 'Revealing Home must preserve player focus');
    const sources = await desktopCapturer.getSources({types: ['screen'], thumbnailSize: {width: display.size.width * display.scaleFactor, height: display.size.height * display.scaleFactor}});
    const shot = sources.find(source => source.display_id === String(display.id)).thumbnail;
    await fs.writeFile(path.join(output, 'fullscreen-revealed.png'), shot.toPNG());
    const pixels = shot.toBitmap(), dimensions = shot.getSize();
    const x = Math.round((bounds.x - display.bounds.x + 60) / display.bounds.width * dimensions.width);
    const y = Math.round((bounds.y - display.bounds.y + 12) / display.bounds.height * dimensions.height);
    const offset = (y * dimensions.width + x) * 4;
    assert.ok(pixels[offset + 2] < 45 && pixels[offset + 1] < 65, 'Home must be composited above the blue fullscreen fixture');

    // A touch at the hidden sensor reveals without invoking Home; a second tap returns.

    point = {x: bounds.x - 200, y: bounds.y};
    overlay.edgeShape(false);
    await overlay.webContents.executeJavaScript('document.querySelector("#edgeSensor").dispatchEvent(new PointerEvent("pointerdown",{pointerType:"touch",bubbles:true,cancelable:true}))');
    await delay(100);
    assert.equal(returned, false);
    assert.equal(await overlay.webContents.executeJavaScript('document.querySelector("button").classList.contains("expanded")'), true);
    await overlay.webContents.executeJavaScript('document.querySelector("button").click()');
    assert.equal(returned, true);
    console.log('PASS hidden pixels, native edge reveal above fullscreen, preserved focus, touch reveal and Home return');
    overlay.destroy(); fixture.destroy(); clearTimeout(deadline); app.exit(0);
  }).catch(error => {console.error(error.stack); clearTimeout(deadline); app.exit(1);});
}
