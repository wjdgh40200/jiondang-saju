package com.jiondang.saju;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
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
import java.util.concurrent.CountDownLatch;

/**
 * 지온사주 사주·궁합 — GitHub Pages에 올린 웹앱(https://wjdgh40200.github.io/jiondang-saju/)을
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

    // WebView.getUrl() 은 UI 스레드에서만 부를 수 있다. @JavascriptInterface 메서드는 JavaBridge
    // 백그라운드 스레드에서 불리므로, UI 스레드(WebViewClient 콜백)에서 갱신한 주소를 여기(
    // volatile)에 두고 JsBridge 는 이 값만 읽는다.
    private volatile String currentUrl = HOME_URL;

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
                currentUrl = url == null ? "" : url;
                progressBar.setVisibility(View.VISIBLE);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                currentUrl = url == null ? "" : url;
                progressBar.setVisibility(View.GONE);
            }

            @Override
            public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
                // 해시 이동처럼 새 문서를 불러오지 않는 주소 변경도 반영한다.
                currentUrl = url == null ? "" : url;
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

    /** 지온사주 페이지는 앱 안에서, 다른 사이트·전화·메일 링크는 밖으로 넘긴다. */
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
        // pdfBegin 과 pdfEnd 사이에만 조각을 받는다. begin 을 거치지 않았거나 도중에
        // 상태가 깨진 경우 남아 있던 buffer 로 엉뚱한 파일을 저장하지 않도록 막는다.
        private boolean receiving = false;
        private String fileName = "지온사주_사주리포트.pdf";
        private String action = "save";
        private String token = "";

        private boolean fromHome() {
            // @JavascriptInterface 메서드는 UI 스레드가 아닌 JavaBridge 스레드에서 불린다.
            // 여기서 webView.getUrl() 을 부르면 "Calling View methods on another thread" 예외가
            // 나므로, UI 스레드에서 갱신되는 currentUrl 만 읽는다.
            String u = currentUrl;
            return u != null && u.startsWith(HOME_URL);
        }

        @JavascriptInterface
        public synchronized void pdfBegin(String name, String act, String tok) {
            // 이전 호출의 상태가 남지 않도록 매번 action·fileName·token 을 먼저 확실히 세팅한다.
            buffer.setLength(0);
            receiving = false;
            fileName = sanitizeFileName(name);
            action = "share".equalsIgnoreCase(act == null ? "" : act.trim()) ? "share" : "save";
            token = tok == null ? "" : tok;
            if (!fromHome()) {
                // 지온사주 페이지가 아니면 받지 않는다(pdfEnd 가 실패로 알린다).
                return;
            }
            try {
                buffer.ensureCapacity(1024 * 1024);
            } catch (OutOfMemoryError ignored) {
                // 미리 잡아 두기만 하는 용량이라 실패해도 조각을 받으면서 늘어난다.
            }
            receiving = true;
        }

        @JavascriptInterface
        public synchronized void pdfChunk(String chunk) {
            if (chunk == null || !receiving) return;
            // 비정상적으로 큰 입력은 막는다(리포트 PDF 는 1~3MB 수준).
            // 한도를 넘으면 이번 전송은 통째로 버린다(잘린 PDF 를 저장하지 않는다).
            if (buffer.length() + chunk.length() > 24 * 1024 * 1024) {
                receiving = false;
                buffer.setLength(0);
                return;
            }
            buffer.append(chunk);
        }

        @JavascriptInterface
        public void pdfEnd(String tok) {
            final String fName, fAction, fToken;
            final String base64;
            final boolean fReady;
            synchronized (this) {
                fReady = receiving;
                fName = fileName;
                fAction = action;
                fToken = (tok == null || tok.isEmpty()) ? token : tok;
                base64 = fReady ? buffer.toString() : "";
                buffer.setLength(0);
                receiving = false;
                fileName = "지온사주_사주리포트.pdf";
                action = "save";
                token = "";
            }
            if (!fReady) {
                // pdfBegin 이 거절되었거나 조각이 한도를 넘어 버려진 상태 — 저장하지 않고 실패를 알린다.
                final String fToken2 = fToken;
                final String fName2 = fName;
                runOnUiThread(() -> notifyJs(fToken2, false,
                        "PDF를 저장하지 못했습니다. 지온사주 페이지를 새로 열고 다시 눌러 주세요.", fName2));
                return;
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
        if (n.isEmpty()) n = "지온사주_사주리포트";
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
        final Uri uri = ReportFileProvider.uriFor(fileName);
        // startActivity 는 UI 스레드에서만 부른다(pdfEnd 는 작업 스레드에서 돈다).
        // ActivityNotFoundException(공유할 앱 없음)은 그대로 pdfEnd 로 던져 다운로드 저장으로 넘어가게 한다.
        final String[] result = new String[1];
        final Exception[] error = new Exception[1];
        final CountDownLatch latch = new CountDownLatch(1);
        runOnUiThread(() -> {
            try {
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType("application/pdf");
                send.putExtra(Intent.EXTRA_STREAM, uri);
                send.putExtra(Intent.EXTRA_SUBJECT, fileName);
                // 최신 안드로이드(One UI·Android 11+)에서 EXTRA_STREAM 만으로는 임시 읽기
                // 권한이 카카오톡까지 전달되지 않는 경우가 있다. ClipData 에 같은 URI 를 넣어
                // FLAG_GRANT_READ_URI_PERMISSION 이 URI 와 함께 넘어가게 한다.
                send.setClipData(ClipData.newUri(getContentResolver(), fileName, uri));
                send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                Intent chooser = Intent.createChooser(send, "PDF 보내기");
                chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                startActivity(chooser);
                result[0] = "공유 창을 열었습니다 — 카톡을 골라 주세요";
            } catch (ActivityNotFoundException e) {
                error[0] = e;
            } catch (Exception e) {
                error[0] = e;
            } finally {
                latch.countDown();
            }
        });
        latch.await();
        if (error[0] instanceof ActivityNotFoundException) throw (ActivityNotFoundException) error[0];
        if (error[0] != null) throw error[0];
        return result[0] == null ? "공유 창을 열었습니다 — 카톡을 골라 주세요" : result[0];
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
