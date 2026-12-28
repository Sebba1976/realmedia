package com.realapps.tvaudioprobe;

import android.app.Activity;
import android.os.Bundle;
import android.os.Build;
import android.media.*;
import android.content.pm.PackageManager;
import android.widget.ScrollView;
import android.widget.TextView;
import org.json.*;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

// An offline, separately installed diagnostic. It queries real media APIs and plays only its own optional PCM test signal.

public final class AudioProbe extends Activity {
 private TextView view;
 private static JSONArray array(int[] values){JSONArray output=new JSONArray();for(int value:values)output.put(value);return output;}
 private JSONObject device(AudioDeviceInfo value)throws Exception {if(value==null)return null;return new JSONObject().put("type",value.getType()).put("channelCounts",array(value.getChannelCounts())).put("channelMasks",array(value.getChannelMasks())).put("encodings",array(value.getEncodings())).put("sampleRates",array(value.getSampleRates()));}
 @Override public void onCreate(Bundle state){super.onCreate(state);view=new TextView(this);view.setTextSize(16);view.setPadding(24,24,24,24);view.setText("Querying actual guest audio capabilities…");ScrollView scroll=new ScrollView(this);scroll.addView(view);setContentView(scroll);final int play=getIntent().getIntExtra("playChannels",0);new Thread(()->probe(play),"owned-audio-test").start();}
 private void probe(int play){JSONObject report=new JSONObject();try{
  report.put("run",getIntent().getStringExtra("run")).put("basis","Capabilities and own diagnostic PCM only; no service or physical HDMI measurement").put("model",Build.MODEL).put("api",Build.VERSION.SDK_INT).put("abis",new JSONArray(Build.SUPPORTED_ABIS)).put("leanback",getPackageManager().hasSystemFeature(PackageManager.FEATURE_LEANBACK));
  AudioManager manager=(AudioManager)getSystemService(AUDIO_SERVICE);JSONArray devices=new JSONArray();for(AudioDeviceInfo item:manager.getDevices(AudioManager.GET_DEVICES_OUTPUTS))devices.put(device(item));report.put("devices",devices);
  AudioAttributes attributes=new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MOVIE).build();JSONArray formats=new JSONArray();
  for(int encoding:new int[]{AudioFormat.ENCODING_PCM_16BIT,AudioFormat.ENCODING_AC3,AudioFormat.ENCODING_E_AC3})for(int channels:new int[]{2,6,8}){int mask=channels==2?AudioFormat.CHANNEL_OUT_STEREO:channels==6?AudioFormat.CHANNEL_OUT_5POINT1:AudioFormat.CHANNEL_OUT_7POINT1_SURROUND;AudioFormat format=new AudioFormat.Builder().setEncoding(encoding).setSampleRate(48000).setChannelMask(mask).build();JSONObject item=new JSONObject().put("encoding",encoding).put("requestedChannels",channels).put("sampleRate",48000);
   try{item.put("directPlaybackSupported",AudioTrack.isDirectPlaybackSupported(format,attributes));}catch(Exception error){item.put("queryError",error.toString());}
   if(encoding==AudioFormat.ENCODING_PCM_16BIT){AudioTrack track=null;try{int minimum=AudioTrack.getMinBufferSize(48000,mask,encoding);item.put("minimumBufferBytes",minimum);if(minimum<0)throw new IllegalStateException("AudioTrack rejects this PCM format");track=new AudioTrack.Builder().setAudioAttributes(attributes).setAudioFormat(format).setBufferSizeInBytes(Math.max(minimum,4800*channels*2)).setTransferMode(AudioTrack.MODE_STREAM).build();item.put("initialized",track.getState()==AudioTrack.STATE_INITIALIZED).put("configuredTrackChannels",track.getChannelCount());track.play();track.write(new short[4800*channels],0,4800*channels,AudioTrack.WRITE_BLOCKING);Thread.sleep(150);item.put("routedDevice",device(track.getRoutedDevice()));
     if(play==channels){item.put("sourceChannels",channels).put("sourceEncoding","own PCM16 channel-isolated diagnostic; low amplitude");for(int slot=0;slot<channels;slot++){short[] signal=new short[28800*channels];double frequency=slot==3?60:500+slot*100;for(int frame=0;frame<28800;frame++){double envelope=Math.min(1,Math.min(frame,28799-frame)/480.0);signal[frame*channels+slot]=(short)(320*Math.max(0,envelope)*Math.sin(2*Math.PI*frequency*frame/48000));}int written=track.write(signal,0,signal.length,AudioTrack.WRITE_BLOCKING);if(written!=signal.length)throw new IllegalStateException("Incomplete diagnostic write: "+written);}track.write(new short[4800*channels],0,4800*channels,AudioTrack.WRITE_BLOCKING);Thread.sleep(400);item.put("writtenFrames",track.getPlaybackHeadPosition()).put("deliveryVerified",false);}
    }catch(Exception error){item.put("playbackError",error.toString());}finally{if(track!=null){track.stop();track.release();}}}
   formats.put(item);
  }report.put("formats",formats);
  JSONArray decoders=new JSONArray();for(MediaCodecInfo info:new MediaCodecList(MediaCodecList.ALL_CODECS).getCodecInfos())if(!info.isEncoder())for(String type:info.getSupportedTypes())if(type.equals("audio/ac3")||type.equals("audio/eac3")){try{decoders.put(new JSONObject().put("name",info.getName()).put("mime",type).put("maxInputChannels",info.getCapabilitiesForType(type).getAudioCapabilities().getMaxInputChannelCount()));}catch(Exception ignored){}}report.put("encodedDecoders",decoders);

  // Read only standard support/security-level properties. Never request a licence, device ID, certificate or key.

  UUID widevine=UUID.fromString("edef8ba9-79d6-4ace-a3c8-27dcd51d21ed");JSONObject drm=new JSONObject().put("schemeSupported",MediaDrm.isCryptoSchemeSupported(widevine));if(drm.getBoolean("schemeSupported")){try(MediaDrm media=new MediaDrm(widevine)){drm.put("securityLevel",media.getPropertyString("securityLevel")).put("maxHdcpLevel",media.getMaxHdcpLevel());}catch(Exception error){drm.put("queryError",error.toString());}}report.put("widevine",drm);
 }catch(Exception error){try{report.put("error",error.toString());}catch(Exception ignored){}}finally{try{String text=report.toString(2);try(FileOutputStream stream=new FileOutputStream(new File(getFilesDir(),"report.json"))){stream.write(text.getBytes(StandardCharsets.UTF_8));}runOnUiThread(()->view.setText(text));}catch(Exception error){runOnUiThread(()->view.setText(error.toString()));}}}
}
