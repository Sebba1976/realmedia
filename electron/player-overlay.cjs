'use strict';

// A non-activating video surface owns local cursor visibility and bottom controls.
// It hides immediately when the launcher loses focus, including during Alt+Tab.

const path=require('node:path');
function createPlayerOverlay({BrowserWindow,getWindow,getVideoHost,dispatch,screen}){
 let window,ready=false,state,boundMain,trackMenuOpen=false;
 const onBlur=()=>{trackMenuOpen=false;if(window?.isVisible()){window.webContents.send('player-overlay:hide');window.hide();}},onFocus=()=>update(state);
 const bounds=()=>{const main=getWindow();if(window&&!window.isDestroyed()&&main&&!main.isDestroyed()){const value=main.getContentBounds(),previous=window.getBounds();if(['x','y','width','height'].some(key=>value[key]!==previous[key]))window.setBounds(value);}};
 const ensure=()=>{if(window&&!window.isDestroyed())return;const main=getWindow();window=new BrowserWindow({parent:getVideoHost()||main,show:false,frame:false,alwaysOnTop:true,transparent:true,focusable:false,skipTaskbar:true,resizable:false,hasShadow:false,thickFrame:false,roundedCorners:false,webPreferences:{preload:path.join(__dirname,'player-overlay-preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}});window.webContents.setWindowOpenHandler(()=>({action:'deny'}));window.webContents.on('will-navigate',event=>event.preventDefault());window.once('ready-to-show',()=>{ready=true;update(state);});window.on('closed',()=>{ready=false;window=null;});bounds();void window.loadFile(path.join(__dirname,'player-overlay.html'));};
 // Keep a clear input surface over video while controls fade, so cursor hiding is local to this video.

 function update(value){if(value?.current!==state?.current)trackMenuOpen=false;state=value;if(!value?.videoVisible||!value.controlsVisible||value.remoteControl)trackMenuOpen=false;const main=getWindow();if(main&&main!==boundMain){boundMain?.removeListener('blur',onBlur);boundMain?.removeListener('focus',onFocus);boundMain=main;main.on('blur',onBlur);main.on('focus',onFocus);}const active=value?.videoVisible&&value.current&&main?.isVisible()&&!main.isMinimized()&&main.isFocused();if(!active){window?.hide();return;}ensure();if(!ready)return;bounds();window.setIgnoreMouseEvents(false);window.webContents.send('player-overlay:state',value);if(!window.isVisible()){window.showInactive();window.moveTop();}}
 function shape(sender,rectangles){if(sender!==window?.webContents||!Array.isArray(rectangles))return;const [width,height]=window.getSize();const valid=rectangles.slice(0,40).filter(rect=>['x','y','width','height'].every(key=>Number.isFinite(rect[key]))).map(rect=>({x:Math.max(0,Math.floor(rect.x)),y:Math.max(0,Math.floor(rect.y)),width:Math.min(width,Math.max(1,Math.ceil(rect.width))),height:Math.min(height,Math.max(1,Math.ceil(rect.height)))}));window.setShape(valid.length?valid:[{x:0,y:0,width:1,height:1}]);}
 function action(sender,value){if(!window||sender!==window.webContents)throw Error('Playback overlay only');if(!value||!['pause','back','next','previous','queue','settings','mute','volume','seek','seek-relative','audio','subtitle','local','track-menu'].includes(value.action))throw Error('Unsupported overlay action');if(value.action==='track-menu'){if(typeof value.value!=='boolean')throw Error('Invalid track menu');trackMenuOpen=value.value;}if(['volume','seek','seek-relative'].includes(value.action)&&!Number.isFinite(Number(value.value)))throw Error('Invalid value');return dispatch(value);}

 // Only an already-open track list receives these fixed navigation keys; other playback keys retain their behavior.

 function navigate(key){if(!trackMenuOpen||!window?.isVisible()||!getWindow()?.isFocused()||!['up','down','left','right','ok','back'].includes(key))return false;window.webContents.send('player-overlay:key',key);return true;}

 // Non-activating Windows surfaces can retain the last hand cursor after a CSS change.
 // Refresh Chromium's hit test at the unchanged pointer location without moving the system mouse.

 function refreshCursor(sender,point){if(!window||sender!==window.webContents||!window.isVisible()||!getWindow()?.isFocused()||!Number.isFinite(point?.x)||!Number.isFinite(point?.y))return;const bounds=window.getContentBounds();if(point.x<0||point.y<0||point.x>=bounds.width||point.y>=bounds.height)return;const actual=screen?.getCursorScreenPoint();if(actual&&(Math.abs(actual.x-bounds.x-point.x)>2||Math.abs(actual.y-bounds.y-point.y)>2))return;window.webContents.sendInputEvent({type:'mouseMove',x:Math.round(point.x),y:Math.round(point.y)});}
 return {update,shape,action,navigate,refreshCursor,stop(){boundMain?.removeListener('blur',onBlur);boundMain?.removeListener('focus',onFocus);window?.destroy();},getWindow:()=>window};
}
module.exports={createPlayerOverlay};
