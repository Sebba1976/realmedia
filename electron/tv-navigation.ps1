# Move focus between accessible app items using Windows UI Automation, without changing service scripts.
# Load lazily so opening apps and media-only keys keep their existing startup path.

function Move-TvItem([IntPtr]$Window, [string]$Direction, [bool]$Browser) {
 if (!('TvItemNavigation' -as [type])) {
  Add-Type -ReferencedAssemblies UIAutomationClient,UIAutomationTypes,WindowsBase,System.Core -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Automation;

public static class TvItemNavigation {
 [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
 class Item {public AutomationElement Element;public Rect Bounds;public int[] Id;}
 class Snapshot {public List<Item> Items=new List<Item>();public int[] Focus;public bool Editing;}
 static Task<Snapshot> pending;
 static bool Same(int[] a,int[] b){return a!=null&&b!=null&&a.SequenceEqual(b);}

 // Query only the tracked window. Browsers expose page items beneath their Document, excluding browser chrome.
 // A slow provider may finish reading later, but that background task never performs input or changes focus.

 static Snapshot Read(IntPtr window) {
  var result=new Snapshot();var root=AutomationElement.FromHandle(window);var focus=AutomationElement.FocusedElement;
  // A WebContentsView and the launcher may both expose Documents. Follow focused ancestry inside this window.

  AutomationElement focusedDocument=null;bool inside=false;var ancestor=focus;var rootId=root.GetRuntimeId();
  for(int depth=0;ancestor!=null&&depth<40;depth++){
   if(Same(ancestor.GetRuntimeId(),rootId)){inside=true;break;}
   if(focusedDocument==null&&ancestor.Current.ControlType==ControlType.Document)focusedDocument=ancestor;
   ancestor=TreeWalker.ControlViewWalker.GetParent(ancestor);
  }
  if(inside&&focusedDocument!=null)root=focusedDocument;
  else{
   var documents=root.FindAll(TreeScope.Descendants,new AndCondition(new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.Document),new PropertyCondition(AutomationElement.IsOffscreenProperty,false)));
   if(documents.Count>1)return result;if(documents.Count==1)root=documents[0];
  }
  if(focus!=null){var type=focus.Current.ControlType;result.Focus=focus.GetRuntimeId();result.Editing=type==ControlType.Edit||type==ControlType.ComboBox||type==ControlType.Slider||type==ControlType.TreeItem||type==ControlType.ListItem;}
  if(result.Editing)return result;
  var types=new[]{ControlType.Button,ControlType.Hyperlink,ControlType.Custom,ControlType.ListItem,ControlType.TabItem,ControlType.MenuItem,ControlType.RadioButton,ControlType.CheckBox};
  var condition=new AndCondition(new PropertyCondition(AutomationElement.IsKeyboardFocusableProperty,true),new PropertyCondition(AutomationElement.IsEnabledProperty,true),new OrCondition(types.Select(type=>(Condition)new PropertyCondition(AutomationElement.ControlTypeProperty,type)).ToArray()));
  var cache=new CacheRequest();cache.Add(AutomationElement.BoundingRectangleProperty);cache.Add(AutomationElement.IsOffscreenProperty);cache.Add(ScrollItemPattern.Pattern);
  using(cache.Activate()){
   var elements=root.FindAll(TreeScope.Descendants,condition);
   foreach(AutomationElement element in elements){
    if(result.Items.Count>=600)break;
    var bounds=element.Cached.BoundingRectangle;if(bounds.IsEmpty||bounds.Width<8||bounds.Height<8)continue;
    object scroll;if(element.Cached.IsOffscreen&&!element.TryGetCachedPattern(ScrollItemPattern.Pattern,out scroll))continue;
    result.Items.Add(new Item{Element=element,Bounds=bounds,Id=element.GetRuntimeId()});
   }
  }
  return result;
 }

 // Prefer an aligned neighbour in the requested direction; OK remains the app's native Enter key.
 // Text editing, native list selection and playback sliders retain their own arrow handling.

 public static int Neighbour(Rect[] items,int current,string direction){
  if(current<0||current>=items.Length||!new[]{"up","down","left","right"}.Contains(direction))return -1;
  bool horizontal=direction=="left"||direction=="right",positive=direction=="right"||direction=="down";var bounds=items[current];
  return items.Select((item,index)=>new{Bounds=item,Index=index}).Where(item=>item.Index!=current)
   .Select(item=>new{item.Bounds,item.Index,DX=item.Bounds.X+item.Bounds.Width/2-bounds.X-bounds.Width/2,DY=item.Bounds.Y+item.Bounds.Height/2-bounds.Y-bounds.Height/2})
   .Select(item=>new{item.Index,Primary=horizontal?item.DX:item.DY,Score=Math.Abs(horizontal?item.DX:item.DY)+4*Math.Abs(horizontal?item.DY:item.DX),Aligned=horizontal?item.Bounds.Bottom>bounds.Top&&item.Bounds.Top<bounds.Bottom:item.Bounds.Right>bounds.Left&&item.Bounds.Left<bounds.Right})
   .Where(item=>positive?item.Primary>5:item.Primary< -5).OrderByDescending(item=>item.Aligned).ThenBy(item=>item.Score).Select(item=>item.Index).DefaultIfEmpty(-1).First();
 }
 public static bool Move(IntPtr window,string direction) {
  if(direction!="up"&&direction!="down"&&direction!="left"&&direction!="right")return false;
  if(GetForegroundWindow()!=window)return false;
  try{
   if(pending!=null&&!pending.IsCompleted)return false;
   pending=Task.Run(()=>Read(window));if(!pending.Wait(700))return false;
   var snapshot=pending.Result;if(snapshot.Editing||snapshot.Items.Count==0)return false;
   var current=snapshot.Items.FirstOrDefault(item=>Same(item.Id,snapshot.Focus));Item next;
   if(current==null)next=snapshot.Items.FirstOrDefault(item=>item.Bounds.Width>=80&&item.Bounds.Height>=70&&!item.Element.Current.IsOffscreen)??snapshot.Items.FirstOrDefault(item=>!item.Element.Current.IsOffscreen);
   else{int index=Neighbour(snapshot.Items.Select(item=>item.Bounds).ToArray(),snapshot.Items.IndexOf(current),direction);next=index<0?null:snapshot.Items[index];}
   if(next==null||GetForegroundWindow()!=window)return false;
   object pattern;if(next.Element.TryGetCurrentPattern(ScrollItemPattern.Pattern,out pattern))((ScrollItemPattern)pattern).ScrollIntoView();
   if(GetForegroundWindow()!=window)return false;
   next.Element.SetFocus();return true;
  }catch{return false;}
 }
}
'@
 }
 return [TvItemNavigation]::Move($Window,$Direction)
}
