package com.jiondang.saju;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.ProgressBar;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * 지온당 사주·궁합 — GitHub Pages에 올린 웹앱(https://wjdgh40200.github.io/jiondang-saju/)을
 * 안드로이드 WebView로 감싼 앱. 웹사이트를 고치면 앱도 자동으로 최신 내용을 보여 준다.
 *
 * 전체 리포트 PDF 저장·카톡 PDF 전송:
 *   웹 페이지의 JS 가 만든 PDF 바이트(base64)를 AndroidBridge.pdfBegin/pdfChunk/pdfEnd 로
 *   나눠 받아 폰 다운로드 폴더에 저장하거나, 안드로이드 공유 시트(ACTION_SEND,
 *   application/pdf)로 카카오톡 등에 바로 보낸다.
 */
public class MainActivity extends Activity {

    private static final String HOME_URL = "https://wjdgh40200.github.io/jiondang-saju/";
    private static final String HOME_HOST = "wjdgh40200.github.io";
    private static final String HOME_PATH = "/jiondang-saju";

    private WebView webView;
    private ProgressBar progressBar;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        webView = findViewById(R.id.web_view);
        progressBar = findViewById(R.id.progress_bar);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setMediaPlaybackRequiresUserGesture(false);

        CookieManager.getInstance().setAcceptCookie(true);

        webView.setBackgroundColor(0xFFF7F3EB);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);

        // JS → 네이티브: 전체 리포트 PDF 저장·공유
        webView.addJavascriptInterface(new JsBridge(), "AndroidBridge");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return handleUri(request.getUrl());
            }

            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleUri(Uri.parse(url));
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                progressBar.setVisibility(View.VISIBLE);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                progressBar.setVisibility(View.GONE);
            }
        });

        // 파일 내려받기는 브라우저에 맡긴다 (앱 안에서는 PDF 를 AndroidBridge 로 직접 저장한다).
        webView.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) ->
                openOutside(Uri.parse(url)));

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(HOME_URL);
        }
    }

    /** 지온당 페이지는 앱 안에서, 다른 사이트·전화·메일 링크는 밖으로 넘긴다. */
    private boolean handleUri(Uri uri) {
        if (uri == null) {
            return false;
        }
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
        if ("http".equals(scheme) || "https".equals(scheme)) {
            String path = uri.getPath() == null ? "" : uri.getPath();
            if (HOME_HOST.equalsIgnoreCase(uri.getHost()) && path.startsWith(HOME_PATH)) {
                return false; // 앱 안 WebView에서 그대로 연다
            }
        }
        openOutside(uri);
        return true;
    }

    private void openOutside(Uri uri) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addCategory(Intent.CATEGORY_BROWSABLE);
            startActivity(intent);
        } catch (ActivityNotFoundException ignored) {
            // 이 폰에 해당 앱이나 브라우저가 없으면 아무 것도 하지 않는다.
        }
    }

    /* =====================================================================
       PDF 저장 · 공유 다리 (웹 페이지의 JDReport 가 부른다)
       pdfBegin(파일이름, "save"|"share", token) → pdfChunk(base64 조각)* → pdfEnd(token)
       끝나면 웹 페이지의 JDReport.onNativeResult(token, ok, message, fileName) 을 부른다.
       ===================================================================== */
    private final class JsBridge {
        private final StringBuilder buffer = new StringBuilder();
        private String fileName = "지온당_사주리포트.pdf";
        private String action = "save";
        private String token = "";

        private boolean fromHome() {
            try {
                String u = webView == null ? null : webView.getUrl();
                return u != null && u.startsWith(HOME_URL);
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public synchronized void pdfBegin(String name, String act, String tok) {
            if (!fromHome()) return;
            buffer.setLength(0);
            buffer.ensureCapacity(1024 * 1024);
            fileName = sanitizeFileName(name);
            action = "share".equals(act) ? "share" : "save";
            token = tok == null ? "" : tok;
        }

        @JavascriptInterface
        public synchronized void pdfChunk(String chunk) {
            if (chunk == null) return;
            // 비정상적으로 큰 입력은 막는다(리포트 PDF 는 1~3MB 수준).
            if (buffer.length() + chunk.length() > 24 * 1024 * 1024) return;
            buffer.append(chunk);
        }

        @JavascriptInterface
        public void pdfEnd(String tok) {
            final String fName, fAction, fToken;
            final String base64;
            synchronized (this) {
                fName = fileName;
                fAction = action;
                fToken = (tok == null || tok.isEmpty()) ? token : tok;
                base64 = buffer.toString();
                buffer.setLength(0);
            }
            new Thread(() -> {
                boolean ok = false;
                String message;
                try {
                    byte[] pdf = Base64.decode(base64, Base64.DEFAULT);
                    if (pdf.length < 5 || pdf[0] != '%' || pdf[1] != 'P' || pdf[2] != 'D' || pdf[3] != 'F') {
                        throw new IllegalArgumentException("not a pdf");
                    }
                    if ("share".equals(fAction)) {
                        message = sharePdf(pdf, fName);
                        ok = true;
                    } else {
                        String where = saveToDownloads(pdf, fName);
                        message = "PDF를 저장했습니다 — " + where;
                        ok = true;
                    }
                } catch (ActivityNotFoundException e) {
                    // 공유할 앱이 없으면 다운로드 폴더에라도 저장한다.
                    try {
                        String where = saveToDownloads(Base64.decode(base64, Base64.DEFAULT), fName);
                        message = "공유할 앱이 없어 다운로드 폴더에 저장했습니다 — " + where;
                        ok = true;
                    } catch (Exception e2) {
                        message = "PDF를 저장하지 못했습니다.";
                    }
                } catch (Exception e) {
                    message = "PDF를 저장하지 못했습니다.";
                }
                final boolean fOk = ok;
                final String fMsg = message;
                runOnUiThread(() -> notifyJs(fToken, fOk, fMsg, fName));
            }).start();
        }
    }

    private void notifyJs(String token, boolean ok, String message, String fileName) {
        if (webView == null) return;
        try {
            String js = "window.JDReport&&window.JDReport.onNativeResult&&window.JDReport.onNativeResult("
                    + JSONObject.quote(token) + "," + ok + "," + JSONObject.quote(message) + ","
                    + JSONObject.quote(fileName) + ")";
            webView.evaluateJavascript(js, null);
        } catch (Exception ignored) {
        }
    }

    private static String sanitizeFileName(String name) {
        String n = name == null ? "" : name;
        n = n.replaceAll("[\\\\/:*?\"<>|\\r\\n\\t]+", "_").trim();
        if (n.length() > 80) n = n.substring(0, 80);
        if (n.isEmpty()) n = "지온당_사주리포트";
        if (!n.toLowerCase().endsWith(".pdf")) n = n + ".pdf";
        return n;
    }

    /** 폰의 다운로드 폴더에 PDF 를 저장하고, 어디에 저장했는지 돌려준다. */
    private String saveToDownloads(byte[] pdf, String fileName) throws Exception {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContentResolver resolver = getContentResolver();
            ContentValues values = new ContentValues();
            values.put(MediaStore.Downloads.DISPLAY_NAME, fileName);
            values.put(MediaStore.Downloads.MIME_TYPE, "application/pdf");
            values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            values.put(MediaStore.Downloads.IS_PENDING, 1);
            Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri == null) throw new IllegalStateException("insert failed");
            try (OutputStream os = resolver.openOutputStream(uri)) {
                if (os == null) throw new IllegalStateException("open failed");
                os.write(pdf);
                os.flush();
            }
            values.clear();
            values.put(MediaStore.Downloads.IS_PENDING, 0);
            resolver.update(uri, values, null, null);
            return "다운로드/" + fileName;
        }
        // 안드로이드 9 이하: 앱 전용 다운로드 폴더(권한 없이 저장 가능)
        File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (dir == null) dir = new File(getFilesDir(), "Download");
        if (!dir.exists()) //noinspection ResultOfMethodCallIgnored
            dir.mkdirs();
        File out = new File(dir, fileName);
        try (FileOutputStream fos = new FileOutputStream(out)) {
            fos.write(pdf);
            fos.flush();
        }
        return out.getAbsolutePath();
    }

    /** 만든 PDF 를 카톡 등으로 보낼 수 있게 안드로이드 공유 시트를 연다. */
    private String sharePdf(byte[] pdf, String fileName) throws Exception {
        File dir = new File(getCacheDir(), "report");
        if (!dir.exists()) //noinspection ResultOfMethodCallIgnored
            dir.mkdirs();
        File out = new File(dir, fileName);
        try (FileOutputStream fos = new FileOutputStream(out)) {
            fos.write(pdf);
            fos.flush();
        }
        Uri uri = ReportFileProvider.uriFor(fileName);
        Intent send = new Intent(Intent.ACTION_SEND);
        send.setType("application/pdf");
        send.putExtra(Intent.EXTRA_STREAM, uri);
        send.putExtra(Intent.EXTRA_SUBJECT, fileName);
        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        Intent chooser = Intent.createChooser(send, "PDF 보내기");
        chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        startActivity(chooser);
        return "공유 창을 열었습니다 — 카톡을 골라 주세요";
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
        }
    }

    @Override
    protected void onPause() {
        if (webView != null) {
            webView.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.loadUrl("about:blank");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
