using System;
using System.Collections.Generic;
using System.Drawing;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

// An owned Windows streaming surface uses normal WebView2 playback and private local profiles.
// No launcher bridge, host objects, service script replacements or licence interception enter the page.

class StreamingWindow : Form {
 readonly WebView2 browser=new WebView2();readonly JavaScriptSerializer json=new JavaScriptSerializer();
 readonly Dictionary<string,object> config;readonly object outputLock=new object();int pointerX=160,pointerY=120;
 bool ready,closing;Task inputQueue=Task.FromResult(0);
 public StreamingWindow(Dictionary<string,object> config){
  this.config=config;Text="Real Media Streaming";ShowInTaskbar=false;BackColor=Color.Black;FormBorderStyle=FormBorderStyle.None;
  var bounds=Value(config,"bounds",null) as Dictionary<string,object>;if(bounds!=null){StartPosition=FormStartPosition.Manual;Bounds=new Rectangle(Convert.ToInt32(bounds["x"]),Convert.ToInt32(bounds["y"]),Math.Max(100,Convert.ToInt32(bounds["width"])),Math.Max(80,Convert.ToInt32(bounds["height"])));}
  WindowState=FormWindowState.Maximized;
  try{Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);}catch{}
  browser.Dock=DockStyle.Fill;Controls.Add(browser);
 }
 void Write(string kind,object value){lock(outputLock){Console.WriteLine(kind+" "+json.Serialize(value));}}
 static bool Allowed(string value,bool local){Uri uri;if(!Uri.TryCreate(value,UriKind.Absolute,out uri)||!String.IsNullOrEmpty(uri.UserInfo))return false;return uri.Scheme=="https"||(local&&uri.Scheme=="http"&&uri.IsLoopback);}
 object Value(Dictionary<string,object> data,string key,object fallback){object value;return data.TryGetValue(key,out value)?value:fallback;}
 bool Local {get{return Convert.ToBoolean(Value(config,"allowLoopback",false));}}
 protected override async void OnShown(EventArgs args){base.OnShown(args);try{
  var url=Convert.ToString(Value(config,"url",""));if(!Allowed(url,Local))throw new Exception("Unsupported address");
  var environment=await CoreWebView2Environment.CreateAsync(null,Convert.ToString(config["profile"]),new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required"));
  await browser.EnsureCoreWebView2Async(environment);var core=browser.CoreWebView2;
  core.Settings.AreHostObjectsAllowed=false;core.Settings.IsWebMessageEnabled=false;core.Settings.AreDefaultContextMenusEnabled=true;core.Settings.AreDevToolsEnabled=false;
  core.NavigationStarting+=(sender,eventArgs)=>{if(!Allowed(eventArgs.Uri,Local))eventArgs.Cancel=true;};
  core.NewWindowRequested+=(sender,eventArgs)=>{eventArgs.Handled=true;if(Allowed(eventArgs.Uri,Local))core.Navigate(eventArgs.Uri);};
  core.ContainsFullScreenElementChanged+=(sender,eventArgs)=>{WindowState=FormWindowState.Maximized;};
  core.ProcessFailed+=(sender,eventArgs)=>{Write("NOTICE",new{error="The streaming browser stopped. Return Home and reopen this item."});};
  // Only decoder format metadata is exported; URLs, titles, cookies, requests and licence data are never logged.

  try{core.GetDevToolsProtocolEventReceiver("Media.playerPropertiesChanged").DevToolsProtocolEventReceived+=(sender,eventArgs)=>AudioProperties(eventArgs.ParameterObjectAsJson);await core.CallDevToolsProtocolMethodAsync("Media.enable","{}");}catch{}
  core.Navigate(url);ready=true;Write("READY",new{handle=Handle.ToInt64(),width=ClientSize.Width,height=ClientSize.Height,runtime=environment.BrowserVersionString});
  var reader=new Thread(()=>{string line;while((line=Console.ReadLine())!=null){if(line.Length>8192)continue;var command=line;try{BeginInvoke(new Action(()=>{inputQueue=inputQueue.ContinueWith(_=>Dispatch(command),TaskScheduler.FromCurrentSynchronizationContext()).Unwrap();}));}catch{break;}}try{BeginInvoke(new Action(Close));}catch{}});reader.IsBackground=true;reader.Start();
 }catch{Write("ERROR",new{error="Windows streaming player could not start. Check that Microsoft Edge WebView2 Runtime is installed."});Close();}}
 void AudioProperties(string value){try{
  var data=json.DeserializeObject(value) as Dictionary<string,object>;var properties=data["properties"] as object[];if(properties==null)return;
  foreach(var property in properties){var p=property as Dictionary<string,object>;if(p==null||Convert.ToString(Value(p,"name",""))!="kAudioTracks")continue;
   var tracks=json.DeserializeObject(Convert.ToString(Value(p,"value","[]"))) as object[];if(tracks==null||tracks.Length==0)return;var track=tracks[0] as Dictionary<string,object>;if(track==null)return;
   int channels;int.TryParse(Convert.ToString(Value(track,"channels",0)),out channels);if(channels<1||channels>32)channels=0;
   var codec=Convert.ToString(Value(track,"codec","unknown"));var layout=Convert.ToString(Value(track,"channel layout","unknown"));
   Write("AUDIO",new{channels=channels,codec=codec.Length<=40?codec:"unknown",layout=layout.Length<=60?layout:"unknown",basis="browser decoder metadata; physical output not measured"});
  }
 }catch{}}
 async Task Protocol(string method,object parameters){await browser.CoreWebView2.CallDevToolsProtocolMethodAsync(method,json.Serialize(parameters));}
 async Task Key(string key,int code){await Protocol("Input.dispatchKeyEvent",new{type="keyDown",key=key,windowsVirtualKeyCode=code});await Protocol("Input.dispatchKeyEvent",new{type="keyUp",key=key,windowsVirtualKeyCode=code});}
 async Task Mouse(string type,int x,int y,string button="none",int count=0){await Protocol("Input.dispatchMouseEvent",new{type=type,x=x,y=y,button=button,clickCount=count});}
 async Task Dispatch(string line){int id=0;try{
  var command=json.DeserializeObject(line) as Dictionary<string,object>;if(command==null||!ready||closing)throw new Exception();id=Convert.ToInt32(command["id"]);var operation=Convert.ToString(command["command"]);
  if(operation=="info"){Write("RESULT",new{id=id,status="WINDOW",window=new{handle=Handle.ToInt64(),width=ClientSize.Width,height=ClientSize.Height}});return;}
  if(operation=="close"){closing=true;Close();Write("RESULT",new{id=id,status="CLOSED"});return;}
  if(operation!="input")throw new Exception();var action=command["action"] as Dictionary<string,object>;if(action==null)throw new Exception();var name=Convert.ToString(action["action"]);
  if(name=="back"){if(browser.CoreWebView2.CanGoBack)browser.CoreWebView2.GoBack();}
  else if(name=="play-pause")await browser.CoreWebView2.ExecuteScriptAsync("(()=>{const media=[...document.querySelectorAll('video,audio')].find(m=>!m.paused)||document.querySelector('video,audio');if(media){if(media.paused)void media.play().catch(()=>{});else media.pause();}})()");
  else if(name=="up"||name=="down"||name=="left"||name=="right"||name=="ok"){
   bool spatial=Convert.ToBoolean(Value(action,"spatial",false));bool moved=false;
   if(spatial&&name!="ok"){Activate();browser.Focus();var windowHandle=Handle;moved=await Task.Run(()=>TvItemNavigation.Move(windowHandle,name));}
   if(!moved){string key=name=="ok"?"Enter":"Arrow"+Char.ToUpper(name[0])+name.Substring(1);int code=name=="ok"?13:name=="left"?37:name=="up"?38:name=="right"?39:40;await Key(key,code);}
  }else if(name=="move"||name=="click"||name=="scroll"||name=="screen-tap"||name=="screen-scroll"){
   int dx=Math.Max(-200,Math.Min(200,Convert.ToInt32(Value(action,"dx",0)))),dy=Math.Max(-200,Math.Min(200,Convert.ToInt32(Value(action,"dy",0))));
   if(name.StartsWith("screen-")){pointerX=(int)(Math.Max(0,Math.Min(1,Convert.ToDouble(action["x"])))*(browser.Width-1));pointerY=(int)(Math.Max(0,Math.Min(1,Convert.ToDouble(action["y"])))*(browser.Height-1));}
   else if(name=="move"){pointerX=Math.Max(0,Math.Min(browser.Width-1,pointerX+dx));pointerY=Math.Max(0,Math.Min(browser.Height-1,pointerY+dy));}
   if(name=="scroll"||name=="screen-scroll")await Protocol("Input.dispatchMouseEvent",new{type="mouseWheel",x=pointerX,y=pointerY,deltaX=-dx,deltaY=-dy});
   else if(name=="click"||name=="screen-tap"){await Mouse("mousePressed",pointerX,pointerY,"left",1);await Mouse("mouseReleased",pointerX,pointerY,"left",1);}else await Mouse("mouseMoved",pointerX,pointerY);
  }else throw new Exception();
  Write("RESULT",new{id=id,status="INPUT_OK"});
 }catch{Write("RESULT",new{id=id,status="DENIED"});}}
 [STAThread]static void Main(){try{var line=Console.ReadLine();if(line==null||line.Length>8192)return;var config=new JavaScriptSerializer().DeserializeObject(line) as Dictionary<string,object>;if(config==null)return;Application.EnableVisualStyles();Application.Run(new StreamingWindow(config));}catch{Console.WriteLine("ERROR {\"error\":\"Windows streaming player could not start.\"}");}}
}
