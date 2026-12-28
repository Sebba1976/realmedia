param([ValidateRange(0,60)][int]$CaptureSeconds=0)
$ErrorActionPreference='Stop'

# Query existing WASAPI endpoints. Never change the default device, speaker configuration, volume or mute.

Add-Type -ReferencedAssemblies System.Web.Extensions -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Diagnostics;
using System.Threading;
using System.Web.Script.Serialization;

public static class TvAudioHost {
 [ComImport,Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class Enumerator {}
 [ComImport,Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IEnum {
  void EnumAudioEndpoints(int flow,uint mask,out IDevices devices);void GetDefaultAudioEndpoint(int flow,int role,out IDevice device);void GetDevice([MarshalAs(UnmanagedType.LPWStr)]string id,out IDevice device);void Register(IntPtr callback);void Unregister(IntPtr callback);
 }
 [ComImport,Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IDevices {void GetCount(out uint count);void Item(uint index,out IDevice device);}
 [ComImport,Guid("D666063F-1587-4E43-81F1-B948E807363F"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IDevice {void Activate(ref Guid id,uint context,IntPtr parameters,[MarshalAs(UnmanagedType.IUnknown)]out object result);void OpenPropertyStore(uint access,out IntPtr store);void GetId([MarshalAs(UnmanagedType.LPWStr)]out string id);void GetState(out uint state);}
 [ComImport,Guid("1CB9AD4C-DBFA-4C32-B178-C2F568A703B2"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IClient {
  [PreserveSig]int Initialize(int mode,uint flags,long duration,long periodicity,IntPtr format,IntPtr session);void GetBufferSize(out uint frames);void GetStreamLatency(out long latency);void GetCurrentPadding(out uint frames);
  [PreserveSig]int IsFormatSupported(int mode,IntPtr format,out IntPtr closest);void GetMixFormat(out IntPtr format);void GetDevicePeriod(out long normal,out long minimum);void Start();void Stop();void Reset();void SetEventHandle(IntPtr handle);void GetService(ref Guid id,[MarshalAs(UnmanagedType.IUnknown)]out object result);
 }
 [ComImport,Guid("C8ADBD64-E71E-48A0-A4DE-185C395CD317"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface ICapture {void GetBuffer(out IntPtr data,out uint frames,out uint flags,out ulong position,out ulong time);void ReleaseBuffer(uint frames);void GetNextPacketSize(out uint frames);}
 static IClient Client(IDevice device){object value;var id=typeof(IClient).GUID;device.Activate(ref id,23,IntPtr.Zero,out value);return (IClient)value;}
 static object Format(IntPtr value){return new {tag=(ushort)Marshal.ReadInt16(value),channels=(ushort)Marshal.ReadInt16(value,2),sampleRate=Marshal.ReadInt32(value,4),bits=(ushort)Marshal.ReadInt16(value,14),channelMask=(ushort)Marshal.ReadInt16(value)==65534?Marshal.ReadInt32(value,20):0};}
 static IntPtr Pcm(int channels){var data=new byte[40];Action<int,byte[]> put=(offset,value)=>Array.Copy(value,0,data,offset,value.Length);put(0,BitConverter.GetBytes((ushort)65534));put(2,BitConverter.GetBytes((ushort)channels));put(4,BitConverter.GetBytes(48000));put(8,BitConverter.GetBytes(48000*channels*2));put(12,BitConverter.GetBytes((ushort)(channels*2)));put(14,BitConverter.GetBytes((ushort)16));put(16,BitConverter.GetBytes((ushort)22));put(18,BitConverter.GetBytes((ushort)16));put(20,BitConverter.GetBytes(channels==2?3:channels==6?63:1599));put(24,new Guid("00000001-0000-0010-8000-00aa00389b71").ToByteArray());var pointer=Marshal.AllocCoTaskMem(data.Length);Marshal.Copy(data,0,pointer,data.Length);return pointer;}

 // Optional loopback retains numerical per-channel levels only. It never saves captured audio or bypasses protected output.

 static object Capture(IDevice device,int seconds){var client=Client(device);IntPtr format=IntPtr.Zero;ICapture capture=null;bool started=false;try{
  client.GetMixFormat(out format);int channels=(ushort)Marshal.ReadInt16(format,2),bits=(ushort)Marshal.ReadInt16(format,14),align=(ushort)Marshal.ReadInt16(format,12),tag=(ushort)Marshal.ReadInt16(format);bool floating=tag==3||(tag==65534&&Marshal.PtrToStructure<Guid>(IntPtr.Add(format,24))==new Guid("00000003-0000-0010-8000-00aa00389b71"));
  if(channels<1||channels>32||!(floating&&bits==32||!floating&&bits==16))throw new Exception("Unsupported loopback sample representation; no conversion assumed.");
  Marshal.ThrowExceptionForHR(client.Initialize(0,0x20000,10000000,0,format,IntPtr.Zero));object service;var id=typeof(ICapture).GUID;client.GetService(ref id,out service);capture=(ICapture)service;client.Start();started=true;
  var sums=new double[channels];var peaks=new double[channels];long samples=0;var windows=new List<object>();var clock=Stopwatch.StartNew();long boundary=500;var slotSum=new double[channels];long slotSamples=0;
  while(clock.ElapsedMilliseconds<seconds*1000){uint packet;capture.GetNextPacketSize(out packet);while(packet>0){IntPtr data;uint frames,flags;ulong position,time;capture.GetBuffer(out data,out frames,out flags,out position,out time);try{var bytes=new byte[checked((int)frames*align)];if((flags&2)==0)Marshal.Copy(data,bytes,0,bytes.Length);for(int frame=0;frame<frames;frame++)for(int channel=0;channel<channels;channel++){int offset=frame*align+channel*(bits/8);double sample=floating?BitConverter.ToSingle(bytes,offset):BitConverter.ToInt16(bytes,offset)/32768.0;sums[channel]+=sample*sample;slotSum[channel]+=sample*sample;peaks[channel]=Math.Max(peaks[channel],Math.Abs(sample));}samples+=frames;slotSamples+=frames;}finally{capture.ReleaseBuffer(frames);}capture.GetNextPacketSize(out packet);}
   if(clock.ElapsedMilliseconds>=boundary){var rms=new double[channels];for(int c=0;c<channels;c++)rms[c]=slotSamples>0?Math.Sqrt(slotSum[c]/slotSamples):0;windows.Add(new{elapsedMs=clock.ElapsedMilliseconds,rms});Array.Clear(slotSum,0,channels);slotSamples=0;boundary+=500;}Thread.Sleep(5);
  }
  var total=new double[channels];for(int c=0;c<channels;c++)total[c]=samples>0?Math.Sqrt(sums[c]/samples):0;return new{basis="shared WASAPI engine loopback; all active shared streams; physical/encoded output unmeasured",format=Format(format),frames=samples,rms=total,peaks,windows};
 }finally{if(started)client.Stop();if(capture!=null)Marshal.ReleaseComObject(capture);if(format!=IntPtr.Zero)Marshal.FreeCoTaskMem(format);Marshal.ReleaseComObject(client);}}
 public static string Run(int seconds){var enumerator=(IEnum)new Enumerator();IDevices devices=null;IDevice primary=null;try{
  enumerator.GetDefaultAudioEndpoint(0,1,out primary);string primaryId;primary.GetId(out primaryId);enumerator.EnumAudioEndpoints(0,1,out devices);uint count;devices.GetCount(out count);var results=new List<object>();
  for(uint i=0;i<count;i++){IDevice device;devices.Item(i,out device);var client=Client(device);IntPtr mix=IntPtr.Zero;try{string id;device.GetId(out id);client.GetMixFormat(out mix);var formats=new List<object>();foreach(int channels in new[]{2,6,8}){var request=Pcm(channels);try{var modes=new List<object>();foreach(int mode in new[]{0,1}){IntPtr closest;int status=client.IsFormatSupported(mode,request,out closest);try{modes.Add(new{mode=mode==0?"shared":"exclusive",hresult="0x"+status.ToString("X8"),exact=status==0,closest=closest==IntPtr.Zero?null:Format(closest)});}finally{if(closest!=IntPtr.Zero)Marshal.FreeCoTaskMem(closest);}}formats.Add(new{channels,sampleRate=48000,bits=16,modes});}finally{Marshal.FreeCoTaskMem(request);}}results.Add(new{index=i,isDefault=id==primaryId,mix=Format(mix),pcmFormatAcceptance=formats});}finally{if(mix!=IntPtr.Zero)Marshal.FreeCoTaskMem(mix);Marshal.ReleaseComObject(client);Marshal.ReleaseComObject(device);}}
  return new JavaScriptSerializer{MaxJsonLength=1048576}.Serialize(new{basis="read-only endpoint format queries; acceptance is not delivery",endpoints=results,capture=seconds>0?Capture(primary,seconds):null});
 }finally{if(primary!=null)Marshal.ReleaseComObject(primary);if(devices!=null)Marshal.ReleaseComObject(devices);Marshal.ReleaseComObject(enumerator);}}
}
'@
[TvAudioHost]::Run($CaptureSeconds)
