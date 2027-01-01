package com.kaspetto.news;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.Intent;
import android.content.Context;
import android.content.ActivityNotFoundException;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.widget.Toast;
import android.graphics.Color;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import java.net.URL;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.Inet6Address;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;
import org.json.JSONArray;
import java.io.ByteArrayInputStream;
import java.util.Locale;

public class MainActivity extends Activity {
  private static final String HOST="appassets.androidplatform.net";
  private static final String HOME="https://"+HOST+"/news/index.html";
  private WebView view;
  @Override public void onCreate(Bundle state) {
    super.onCreate(state);
    view = new WebView(this);
    view.setBackgroundColor(Color.rgb(23,31,41));
    WebSettings s=view.getSettings();
    s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
    s.setDatabaseEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false);
    s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    s.setMediaPlaybackRequiresUserGesture(true);
    s.setSupportMultipleWindows(false); s.setJavaScriptCanOpenWindowsAutomatically(false);
    s.setBuiltInZoomControls(false); s.setDisplayZoomControls(false);
    s.setCacheMode(WebSettings.LOAD_DEFAULT);
    view.setWebViewClient(new WebViewClient(){
      @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest req){
        Uri uri=req.getUrl();
        if(!"https".equals(uri.getScheme())||!HOST.equals(uri.getHost()))return null;
        String path=uri.getPath();
        if(path==null||!path.startsWith("/news/")||path.contains(".."))return notFound();
        if("/news/public-rss".equals(path))return publicRss(uri.getQueryParameter("id"));
        try {
          String asset=path.substring(1);
          InputStream in=getAssets().open(asset);
          String mime=asset.endsWith(".html")?"text/html":asset.endsWith(".css")?"text/css":asset.endsWith(".js")?"application/javascript":asset.endsWith(".json")?"application/json":"application/octet-stream";
          return new WebResourceResponse(mime,"UTF-8",in);
        } catch(Exception e){return notFound();}
      }
      @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest req){
        Uri u=req.getUrl();
        if(!req.isForMainFrame())return false;
        if("kaspetto-download".equals(u.getScheme())){download(u.getQueryParameter("url"),u.getQueryParameter("name"));return true;}
        if("https".equals(u.getScheme())&&HOST.equals(u.getHost()))return false;
        if("https".equals(u.getScheme())||"http".equals(u.getScheme())||"mailto".equals(u.getScheme())){openExternal(u);return true;}
        return true;
      }
      @Override public void onReceivedError(WebView w,WebResourceRequest req,android.webkit.WebResourceError error){
        if(req.isForMainFrame())Toast.makeText(MainActivity.this,"Could not open page",Toast.LENGTH_SHORT).show();
      }
    });
    view.setWebChromeClient(new WebChromeClient());
    view.setDownloadListener(new android.webkit.DownloadListener(){ public void onDownloadStart(String url,String userAgent,String disposition,String mime,long length){ download(url,"Podcast"); }});
    setContentView(view);
    if(state==null||view.restoreState(state)==null)view.loadUrl(HOME);
  }
  private WebResourceResponse publicRss(String id){
    if(id==null||!id.matches("[0-9]{1,16}"))return notFound();
    try{
      byte[] directory=readPublic("https://itunes.apple.com/lookup?id="+id+"&entity=podcast&country=US",1024*1024);
      JSONArray list=new JSONObject(new String(directory,StandardCharsets.UTF_8)).getJSONArray("results");
      String feed=null;
      for(int i=0;i<list.length();i++){JSONObject pod=list.getJSONObject(i);if(id.equals(pod.optString("collectionId"))){feed=pod.optString("feedUrl");break;}}
      if(feed==null||feed.isEmpty())return notFound();
      return new WebResourceResponse("application/rss+xml","UTF-8",new ByteArrayInputStream(readPublic(feed,12*1024*1024)));
    }catch(Exception e){return notFound();}
  }
  private byte[] readPublic(String url,int max) throws Exception{
    for(int hops=0;hops<5;hops++){
      URL u=new URL(url);
      if(!"https".equals(u.getProtocol())||u.getUserInfo()!=null||(u.getPort()!=-1&&u.getPort()!=443))throw new Exception("Unsafe feed");
      String host=u.getHost(); if(host==null||host.indexOf('.')<0||host.contains(":")||host.matches("[0-9.]+"))throw new Exception("Unsafe host");
      for(InetAddress address:InetAddress.getAllByName(host)){byte[] a=address.getAddress();if(address.isAnyLocalAddress()||address.isLoopbackAddress()||address.isSiteLocalAddress()||address.isLinkLocalAddress()||address.isMulticastAddress()||(address instanceof Inet6Address&&(a[0]&0xfe)==0xfc))throw new Exception("Private host");}
      HttpURLConnection c=(HttpURLConnection)u.openConnection();c.setInstanceFollowRedirects(false);c.setConnectTimeout(8000);c.setReadTimeout(10000);c.setRequestProperty("Accept","application/rss+xml, application/xml, application/json, text/xml, */*");c.setRequestProperty("User-Agent","KaspettoPodcast/1.0");
      try{
        int status=c.getResponseCode();if(status>=300&&status<400){String location=c.getHeaderField("Location");if(location==null)throw new Exception("Redirect unavailable");url=new URL(u,location).toString();continue;}
        if(status!=200||c.getContentLengthLong()>max)throw new Exception("Feed unavailable");
        try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] buffer=new byte[16384];int n;while((n=in.read(buffer))!=-1){if(out.size()+n>max)throw new Exception("Feed too large");out.write(buffer,0,n);}return out.toByteArray();}
      }finally{c.disconnect();}
    }
    throw new Exception("Too many redirects");
  }
  private WebResourceResponse notFound(){return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",null,new ByteArrayInputStream(new byte[0]));}
  private void openExternal(Uri uri){try{startActivity(new Intent(Intent.ACTION_VIEW,uri));}catch(ActivityNotFoundException e){Toast.makeText(this,"No app can open this link.",Toast.LENGTH_SHORT).show();}}
  private void download(String url,String name){
    if(url==null)return;Uri uri=Uri.parse(url);if(!"https".equals(uri.getScheme())||uri.getHost()==null)return;
    String filename=(name==null?"Podcast":name).replaceAll("[^a-zA-Z0-9 ._-]","").trim();
    if(filename.isEmpty())filename="Podcast";if(filename.length()>90)filename=filename.substring(0,90);
    String path=uri.getPath()==null?"":uri.getPath().toLowerCase(Locale.ROOT);
    String ext=path.endsWith(".m4a")?".m4a":path.endsWith(".aac")?".aac":path.endsWith(".ogg")?".ogg":".mp3";
    try{
      DownloadManager.Request request=new DownloadManager.Request(uri);
      request.setTitle(filename);request.setDescription("Podcast audio");request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
      if(Build.VERSION.SDK_INT>=29)request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,filename+ext);
      else request.setDestinationInExternalFilesDir(this,Environment.DIRECTORY_DOWNLOADS,filename+ext);
      ((DownloadManager)getSystemService(Context.DOWNLOAD_SERVICE)).enqueue(request);
      Toast.makeText(this,"Download requested",Toast.LENGTH_SHORT).show();
    }catch(Exception e){openExternal(uri);}
  }
  @Override public void onSaveInstanceState(Bundle out){view.saveState(out);super.onSaveInstanceState(out);}
  @Override public void onBackPressed(){if(view.canGoBack())view.goBack();else super.onBackPressed();}
}
