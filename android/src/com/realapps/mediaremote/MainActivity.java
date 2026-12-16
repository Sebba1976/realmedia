package com.realapps.mediaremote;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.http.SslError;
import android.net.wifi.WifiManager;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.SslErrorHandler;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import org.json.JSONArray;
import org.json.JSONObject;
import java.net.DatagramPacket;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.MulticastSocket;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;

// A small native connection screen stays available offline; the PC supplies the current remote interface.

public final class MainActivity extends Activity {
    private FrameLayout root;
    private WebView browser;
    private SharedPreferences preferences;
    private EditText address;
    private TextView status;
    private LinearLayout results;
    private volatile int discoveryGeneration;
    private boolean connectionScreen=true;
    private String activeAddress="";
    private View fullscreenView;
    private WebChromeClient.CustomViewCallback fullscreenCallback;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().setStatusBarColor(Color.rgb(11,16,32));
        getWindow().setNavigationBarColor(Color.rgb(11,16,32));
        preferences=getSharedPreferences("remote",MODE_PRIVATE);
        root=new FrameLayout(this);root.setFitsSystemWindows(true);setContentView(root);
        browser=new WebView(this);browser.setBackgroundColor(Color.rgb(11,16,32));
        WebSettings settings=browser.getSettings();settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);settings.setAllowContentAccess(false);settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        CookieManager.getInstance().setAcceptCookie(true);CookieManager.getInstance().setAcceptThirdPartyCookies(browser,false);
        browser.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request) {
                if(!request.isForMainFrame())return false;
                try { String target=RemoteAddress.normalize(request.getUrl().toString());preferences.edit().putString("address",target).apply();return false; }
                catch(Exception error) { Toast.makeText(MainActivity.this,"Only local launcher addresses can open in this remote.",Toast.LENGTH_SHORT).show();return true; }
            }
            @Override public void onReceivedError(WebView view,WebResourceRequest request,WebResourceError error) {
                if(request.isForMainFrame()&&!connectionScreen&&request.getUrl().toString().startsWith(activeAddress+"/"))runOnUiThread(()->showConnection("Cannot reach the saved launcher. Check the PC or find active launchers."));
            }
            @Override public void onReceivedHttpError(WebView view,WebResourceRequest request,WebResourceResponse response) {
                if(request.isForMainFrame()&&!connectionScreen&&request.getUrl().toString().startsWith(activeAddress+"/")&&response.getStatusCode()>=400)runOnUiThread(()->showConnection("The PC could not open the remote. Check its remote settings."));
            }
            @Override public void onReceivedSslError(WebView view,SslErrorHandler handler,SslError error) {
                handler.cancel();if(!connectionScreen&&error.getUrl().startsWith(activeAddress+"/"))runOnUiThread(()->showConnection("HTTPS certificate is not trusted. Use the no-certificate HTTP address shown on the PC, or configure trusted HTTPS."));
            }
        });
        browser.setWebChromeClient(new WebChromeClient() {
            @Override public void onShowCustomView(View view,CustomViewCallback callback) {
                if(fullscreenView!=null){callback.onCustomViewHidden();return;}
                fullscreenView=view;fullscreenCallback=callback;browser.setVisibility(View.GONE);root.setFitsSystemWindows(false);
                root.addView(view,new FrameLayout.LayoutParams(-1,-1));
                getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY|View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_LAYOUT_STABLE|View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN|View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
                getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            }
            @Override public void onHideCustomView(){leaveFullscreen();}
        });
        String savedAddress=preferences.getString("address","");
        if(savedAddress.isEmpty())showConnection("");else openRemote(savedAddress);
    }

    // The small HTML close button and Android Back both leave full-screen mirror without exiting the app.

    private void leaveFullscreen() {
        if(fullscreenView==null)return;
        root.removeView(fullscreenView);fullscreenView=null;browser.setVisibility(View.VISIBLE);root.setFitsSystemWindows(true);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        WebChromeClient.CustomViewCallback callback=fullscreenCallback;fullscreenCallback=null;if(callback!=null)callback.onCustomViewHidden();
    }
    @Override public void onBackPressed() {
        if(connectionScreen){super.onBackPressed();return;}
        browser.evaluateJavascript("(()=>{if(typeof mirrorOpen!=='undefined'&&mirrorOpen){closeMirror();showControls();return true;}return false;})()",value->{leaveFullscreen();if(!"true".equals(value))showConnection("");});
    }

    private int dp(int value){return Math.round(value*getResources().getDisplayMetrics().density);}
    private TextView text(String value,int size) { TextView view=new TextView(this);view.setText(value);view.setTextColor(Color.rgb(230,237,249));view.setTextSize(size);view.setPadding(0,dp(10),0,dp(10));return view; }
    private Button button(String value,Runnable action) { Button view=new Button(this);view.setText(value);view.setAllCaps(false);view.setMinHeight(dp(52));view.setOnClickListener(v->action.run());return view; }

    // Address entry, saved-host reconnect and native UDP discovery are compiled into the APK, not fetched from a PC.

    private void showConnection(String message) {
        if(isFinishing()||isDestroyed())return;
        connectionScreen=true;discoveryGeneration++;leaveFullscreen();browser.stopLoading();root.removeAllViews();
        ScrollView scroll=new ScrollView(this);scroll.setFillViewport(true);scroll.setBackgroundColor(Color.rgb(11,16,32));
        LinearLayout panel=new LinearLayout(this);panel.setOrientation(LinearLayout.VERTICAL);panel.setPadding(dp(22),dp(18),dp(22),dp(22));scroll.addView(panel);root.addView(scroll,new FrameLayout.LayoutParams(-1,-1));
        panel.addView(text("Real Media Remote",26));
        panel.addView(text("Open the launcher's Mobile remote control settings on your PC. Enter its name or HTTP address, then use its PIN to pair.",16));
        address=new EditText(this);address.setSingleLine(true);address.setTextColor(Color.WHITE);address.setHintTextColor(Color.LTGRAY);address.setHint("Living Room or 192.168.1.10");address.setText(preferences.getString("address",""));address.setInputType(android.text.InputType.TYPE_CLASS_TEXT|android.text.InputType.TYPE_TEXT_VARIATION_URI);panel.addView(address);
        panel.addView(button("Connect",()->openRemote(address.getText().toString())));
        panel.addView(button("Find active launchers",this::findLaunchers));
        status=text(message,15);panel.addView(status);results=new LinearLayout(this);results.setOrientation(LinearLayout.VERTICAL);panel.addView(results);
        panel.addView(text("Use the same local network. Custom names resolve through .local; use the PC's displayed IP address if your network blocks that. Android Back returns here to choose another launcher.",14));
    }
    private void openRemote(String value) {
        try {
            String target=RemoteAddress.normalize(value);discoveryGeneration++;connectionScreen=false;activeAddress=target;preferences.edit().putString("address",target).apply();
            root.removeAllViews();root.addView(browser,new FrameLayout.LayoutParams(-1,-1));browser.setVisibility(View.VISIBLE);browser.loadUrl(target+"/");
        }catch(Exception error){if(!connectionScreen)showConnection(error.getMessage());else if(status!=null)status.setText(error.getMessage());}
    }
    private void findLaunchers() {
        final int generation=++discoveryGeneration;results.removeAllViews();status.setText("Searching this local network…");
        new Thread(()->{
            WifiManager.MulticastLock lock=null;int found=0;Set<String> seen=new HashSet<>();
            try {
                WifiManager wifi=(WifiManager)getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                if(wifi!=null){lock=wifi.createMulticastLock("real-media-discovery");lock.setReferenceCounted(false);lock.acquire();}
                try(MulticastSocket socket=new MulticastSocket(null)) {
                    socket.setReuseAddress(true);socket.bind(new InetSocketAddress(49292));socket.setSoTimeout(500);socket.setTimeToLive(1);InetAddress group=InetAddress.getByName("239.255.55.55");socket.joinGroup(group);
                    long deadline=System.currentTimeMillis()+4500,nextQuery=0;
                    while(generation==discoveryGeneration&&System.currentTimeMillis()<deadline) {
                        if(System.currentTimeMillis()>=nextQuery){byte[] query="{\"query\":true}".getBytes(StandardCharsets.UTF_8);socket.send(new DatagramPacket(query,query.length,group,49292));nextQuery=System.currentTimeMillis()+1000;}
                        byte[] bytes=new byte[16384];DatagramPacket packet=new DatagramPacket(bytes,bytes.length);
                        try {socket.receive(packet);}catch(SocketTimeoutException error){continue;}
                        try {
                            JSONObject peer=new JSONObject(new String(packet.getData(),0,packet.getLength(),StandardCharsets.UTF_8));
                            String peerId=peer.optString("id");if(!"real-media-remote-v1".equals(peer.optString("service"))||!peerId.matches("[a-fA-F0-9-]{36}")||seen.contains(peerId))continue;
                            JSONArray urls=peer.optJSONArray("httpUrls");if(urls==null||urls.length()==0)urls=peer.optJSONArray("urls");if(urls==null||urls.length()==0)continue;
                            String target=RemoteAddress.normalize(urls.getString(0)),name=peer.optString("name","Launcher");if(name.length()>80)name=name.substring(0,80);
                            seen.add(peerId);found++;final String label=name+"\n"+target;
                            runOnUiThread(()->{if(connectionScreen&&generation==discoveryGeneration)results.addView(button(label,()->openRemote(target)));});
                        }catch(Exception ignored){/* Ignore unrelated or malformed LAN packets. */}
                    }
                }
                final int total=found;runOnUiThread(()->{if(connectionScreen&&generation==discoveryGeneration)status.setText(total>0?"Select a launcher above.":"No launcher responded. Check the PC, or connect using its displayed name/IP address.");});
            }catch(Exception error){runOnUiThread(()->{if(connectionScreen&&generation==discoveryGeneration)status.setText("Discovery unavailable. Enter the PC's local address to connect.");});}
            finally{if(lock!=null&&lock.isHeld())lock.release();}
        },"launcher-discovery").start();
    }
    @Override protected void onPause(){super.onPause();discoveryGeneration++;browser.onPause();}
    @Override protected void onResume(){super.onResume();if(browser!=null)browser.onResume();}
    @Override protected void onDestroy(){discoveryGeneration++;leaveFullscreen();browser.destroy();super.onDestroy();}
}
