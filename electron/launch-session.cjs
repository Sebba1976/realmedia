'use strict';

// Keep one launch's window identity in a private helper, not in renderer or persisted data.

const path = require('node:path');
async function createLaunchSession({spawn, launcherPid, target = {}, timeoutMs = 5000}) {
  // PowerShell needs a real file outside Electron's packaged ASAR archive.

  const helper = path.join(__dirname, 'launch-session.ps1').replace(/app\.asar([\\/])/, 'app.asar.unpacked$1');
  const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', helper, '-LauncherPid', String(launcherPid)], {shell: false, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore']});
  let buffer = '', readyResolve, closeResolve, stopped = false,commandQueue=Promise.resolve();
  const ready = new Promise(resolve => {readyResolve = resolve;});
  const finish = status => {if (closeResolve) {const done = closeResolve; closeResolve = null; done(status);}};
  const stop = () => {if (stopped) return; stopped = true; try {child.kill();} catch {} finish('UNAVAILABLE');};
  child.stdin.on?.('error', () => {readyResolve(false); stop();});
  child.stdout.on('data', chunk => {
    buffer += String(chunk);
    let newline;
    while ((newline = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, newline).trim(); buffer = buffer.slice(newline + 1);
      if (line === 'READY') readyResolve(true);
      else if(line.startsWith('WINDOW ')){try{finish(JSON.parse(line.slice(7)));}catch{finish('UNAVAILABLE');}}
      else if (['CLOSED', 'PENDING', 'NOT_FOUND', 'DENIED', 'INPUT_OK','INPUT_FALLBACK','FOCUS_DENIED','TARGET_UNAVAILABLE','INPUT_BLOCKED'].includes(line)) finish(line);
    }
  });
  child.once('error', () => {readyResolve(false); stop();});
  child.once('exit', () => {readyResolve(false); finish('UNAVAILABLE'); stopped = true;});
  const timer = setTimeout(() => readyResolve(false), timeoutMs);
  const ok = await ready; clearTimeout(timer);
  if (!ok) {stop(); return null;}
  return {
    helperPid: child.pid,
    arm(pid = 0) {if (!stopped) child.stdin.write(JSON.stringify({...target, pid}) + '\n');},
    stop,
    input(action) {return this.close('INPUT '+JSON.stringify(action));},
    describe(){return this.close('INFO');},
    close(command = 'CLOSE') {
     // Screen queries and input share one helper pipe without overwriting each other's response.

     const work=commandQueue.then(async()=>{
      if (stopped) return 'UNAVAILABLE';
      const result = new Promise(resolve => {closeResolve = resolve;});
      const deadline = setTimeout(() => finish('UNAVAILABLE'), 3000);
      try {child.stdin.write(command+'\n');} catch {finish('UNAVAILABLE');}
      const status = await result; clearTimeout(deadline); return status;
     });commandQueue=work.catch(()=>{});return work;
    }
  };
}
module.exports = {createLaunchSession};
