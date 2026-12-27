package com.jiondang.saju;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Message;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.ProgressBar;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.CountDownLatch;

/**
 * 지온사주 사주·궁합 — GitHub Pages에 올린 웹앱(https://wjdgh40200.github.io/jiondang-saju/)을
 * 안드로이드 WebView로 감싼 앱. 웹사이트를 고치면 앱도 자동으로 최신 내용을 보여 준다.
 *
 * 전체 리포트 PDF 저장·카톡 PDF 전송:
 *   웹 페이지의 JS 가 만든 PDF 바이트(base64)를 AndroidBridge.pdfBegin/pdfChunk/pdfEnd 로
 *   나눠 받아 폰 다운로드 폴더에 저장하거나, 안드로이드 공유 시트(ACTION_SEND,
 *   application/pdf)로 카카오톡 등에 바로 보낸다.
 *
 * v1.5 — 책장 파일(.html) 저장:
 *   웹의 [💾 책장 파일 저장 (.html)] 이 만든 단독 .html 문자열을 AndroidBridge.htmlBegin/htmlChunk/htmlEnd
 *   로 나눠 받아(한 번에 saveHtml(이름, 내용) 도 가능) 폰 Download/ 폴더에 text/html 로 저장하고,
 *   저장한 파일을 바로 열어 볼 수 있는 [바로 열기] 창을 띄운다.
 *   (v1.4 는 setDownloadListener 가 blob: URL 을 외부 앱으로 넘겨 저장이 실패했고, pdf 브리지는
 *    %PDF 헤더만 허용해 .html 을 저장할 수 없었다.)
 */
public class MainActivity extends Activity {

    private static final String HOME_URL = "https://wjdgh40200.github.io/jiondang-saju/index.html?v=44";
    private static final String HOME_HOST = "wjdgh40200.github.io";
    private static final String HOME_PATH = "/jiondang-saju";
    private static final String NO_APP_KAKAO = "카카오톡 또는 열 수 있는 앱이 없습니다.";
    private static final String NO_APP_GENERIC = "열 수 있는 앱이 없습니다.";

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

        // v1.5 — 새 버전으로 처음 실행할 때는 WebView HTTP 캐시를 비운다(옛 index.html·옛 JS 방지).
        clearCacheOnNewVersion();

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
        // 카톡 공유(카카오 JS SDK) · 새 창 링크(target=_blank) · 오픈채팅 링크를 열기 위해
        // 팝업 창(window.open)을 허용하고, 실제 창은 WebChromeClient.onCreateWindow 에서 가로채 외부로 보낸다.
        settings.setSupportMultipleWindows(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);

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

        // window.open(...) · <a target="_blank"> · 카카오 JS SDK 팝업 → 새 WebView 창을 만들지 않고
        // 주소를 가로채 카카오톡/외부 브라우저로 보낸다.
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, Message resultMsg) {
                // 링크(<a target="_blank">)를 눌러 연 경우 HitTestResult 에 실제 주소가 들어 있다.
                String hitUrl = null;
                try {
                    WebView.HitTestResult hit = view.getHitTestResult();
                    if (hit != null && (hit.getType() == WebView.HitTestResult.SRC_ANCHOR_TYPE
                            || hit.getType() == WebView.HitTestResult.SRC_IMAGE_ANCHOR_TYPE)) {
                        hitUrl = hit.getExtra();
                    }
                } catch (Exception ignored) {
                }
                if (hitUrl != null && !hitUrl.isEmpty()) {
                    routePopup(hitUrl);
                    return false;
                }
                if (resultMsg == null || !(resultMsg.obj instanceof WebView.WebViewTransport)) {
                    return false;
                }
                // 주소를 모르는 window.open("") 은 임시 WebView 로 첫 요청을 받아 가로챈다.
                final WebView popup = new WebView(MainActivity.this);
                popup.getSettings().setJavaScriptEnabled(true);
                popup.getSettings().setDomStorageEnabled(true);
                popup.setWebViewClient(new WebViewClient() {
                    private boolean routed = false;

                    private void route(String url) {
                        if (routed) return;
                        routed = true;
                        routePopup(url);
                        try { popup.stopLoading(); } catch (Exception ignored) { }
                        try { popup.destroy(); } catch (Exception ignored) { }
                    }

                    @Override
                    public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                        if (request == null || request.getUrl() == null) return true;
                        String u = request.getUrl().toString();
                        if ("about:blank".equals(u)) return false;
                        route(u);
                        return true;
                    }

                    @Override
                    @SuppressWarnings("deprecation")
                    public boolean shouldOverrideUrlLoading(WebView v, String url) {
                        if (url == null || "about:blank".equals(url)) return false;
                        route(url);
                        return true;
                    }

                    @Override
                    public void onPageStarted(WebView v, String url, Bitmap favicon) {
                        if (url != null && !"about:blank".equals(url)) {
                            route(url);
                        }
                    }
                });
                try {
                    WebView.WebViewTransport transport = (WebView.WebViewTransport) resultMsg.obj;
                    transport.setWebView(popup);
                    resultMsg.sendToTarget();
                    return true;
                } catch (Exception e) {
                    try { popup.destroy(); } catch (Exception ignored) { }
                    return false;
                }
            }
        });

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(HOME_URL);
        }
    }

    /* =====================================================================
       v1.5 — 새 버전 첫 실행 시 WebView 캐시 정리
       · 앱을 덮어쓰기 업데이트한 뒤 처음 열 때, 예전 버전이 받아 둔 HTTP 캐시(옛 index.html 등)를
         비워 새 웹 페이지가 바로 반영되게 한다. localStorage(결제 초안)·쿠키는 건드리지 않는다.
       ===================================================================== */
    @SuppressWarnings("deprecation")
    private void clearCacheOnNewVersion() {
        try {
            PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
            int vc = (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) ? (int) pi.getLongVersionCode() : pi.versionCode;
            SharedPreferences sp = getSharedPreferences("jion_app", MODE_PRIVATE);
            if (sp.getInt("cache_cleared_version", 0) != vc) {
                try { if (webView != null) webView.clearCache(true); } catch (Exception ignored) { }
                sp.edit().putInt("cache_cleared_version", vc).apply();
            }
        } catch (Exception ignored) {
        }
    }

    /** 지온사주 페이지(호스트 + /jiondang-saju 경로)인지 — 루트·index.html·pay.html·쿼리스트링 모두 포함. */
    private boolean isHomeUri(Uri uri) {
        if (uri == null) return false;
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
        if (!"https".equals(scheme) && !"http".equals(scheme)) return false;
        String path = uri.getPath() == null ? "" : uri.getPath();
        return HOME_HOST.equalsIgnoreCase(uri.getHost()) && path.startsWith(HOME_PATH);
    }

    /** 팝업(window.open / target=_blank)으로 열린 주소를 처리한다. 지온사주 페이지면 앱 안에서 연다. */
    private void routePopup(String url) {
        if (url == null || url.isEmpty()) return;
        Uri uri;
        try {
            uri = Uri.parse(url);
        } catch (Exception e) {
            return;
        }
        if (isHomeUri(uri)) {
            webView.loadUrl(url);
            return;
        }
        handleUri(uri);
    }

    /** 지온사주 페이지는 앱 안에서, 다른 사이트·전화·메일·카카오 스킴 링크는 밖으로 넘긴다. */
    private boolean handleUri(Uri uri) {
        if (uri == null) {
            return false;
        }
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
        if ("http".equals(scheme) || "https".equals(scheme)) {
            if (isHomeUri(uri)) {
                return false; // 앱 안 WebView에서 그대로 연다
            }
            openOutside(uri);
            return true;
        }
        if ("intent".equals(scheme)) {
            openIntentUri(uri);
            return true;
        }
        if ("about".equals(scheme) || "javascript".equals(scheme) || "data".equals(scheme)
                || "blob".equals(scheme)) {
            return false;
        }
        // kakaotalk://, kakaolink://, kakaokompassauth://, storylink://, tel:, mailto:, sms: 등
        openOutside(uri);
        return true;
    }

    private static boolean isKakaoScheme(String scheme) {
        return "kakaotalk".equals(scheme) || "kakaolink".equals(scheme)
                || "kakaokompassauth".equals(scheme) || "storylink".equals(scheme)
                || "kakaoplus".equals(scheme);
    }

    private void openOutside(Uri uri) {
        if (uri == null) return;
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addCategory(Intent.CATEGORY_BROWSABLE);
            startActivity(intent);
        } catch (ActivityNotFoundException e) {
            toast(isKakaoScheme(scheme) ? NO_APP_KAKAO : NO_APP_GENERIC);
        } catch (Exception e) {
            toast(isKakaoScheme(scheme) ? NO_APP_KAKAO : NO_APP_GENERIC);
        }
    }

    /** intent://... (카카오톡 등 앱 열기) — 파싱해 실행하고, 앱이 없으면 browser_fallback_url 로 대신 연다. */
    private void openIntentUri(Uri uri) {
        if (uri == null) return;
        String fallback = null;
        try {
            Intent intent = Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME);
            intent.addCategory(Intent.CATEGORY_BROWSABLE);
            intent.setComponent(null);
            intent.setSelector(null);
            fallback = intent.getStringExtra("browser_fallback_url");
            try {
                startActivity(intent);
                return;
            } catch (ActivityNotFoundException e) {
                // 아래에서 browser_fallback_url 로 폴백
            }
        } catch (Exception e) {
            // 파싱 실패 → 아래 공통 안내
        }
        if (fallback != null && !fallback.isEmpty()) {
            try {
                Uri fb = Uri.parse(fallback);
                String fs = fb.getScheme() == null ? "" : fb.getScheme().toLowerCase();
                if ("https".equals(fs) || "http".equals(fs)) {
                    Intent f = new Intent(Intent.ACTION_VIEW, fb);
                    f.addCategory(Intent.CATEGORY_BROWSABLE);
                    startActivity(f);
                    return;
                }
            } catch (Exception ignored) {
            }
        }
        toast(NO_APP_KAKAO);
    }

    private void toast(final String message) {
        runOnUiThread(() -> {
            try {
                Toast.makeText(MainActivity.this, message, Toast.LENGTH_SHORT).show();
            } catch (Exception ignored) {
            }
        });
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
            // 루트/ · /index.html · /pay.html · 쿼리스트링(예: /?code=...) 모두 지온사주 페이지로 본다.
            String u = currentUrl;
            if (u == null || u.isEmpty()) return false;
            try {
                return isHomeUri(Uri.parse(u));
            } catch (Exception e) {
                return false;
            }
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

        /* =================================================================
           v1.5 — 책장 파일(.html) 저장 다리 (웹의 jbSaveHtmlFile 이 부른다)
           htmlBegin(파일이름, token) → htmlChunk(html 문자열 조각)* → htmlEnd(token)
           끝나면 웹 페이지의 JBSave.onNativeResult(token, ok, message, fileName) 을 부른다.
           · pdf 브리지와 달리 내용이 %PDF 로 시작해야 한다는 조건이 없다(<!DOCTYPE html>/<html> 확인).
           · 한 번에 넘기는 saveHtml(이름, 내용) 도 같은 저장 경로를 쓴다.
           · fileBegin/fileChunk/fileEnd 는 htmlBegin/htmlChunk/htmlEnd 의 다른 이름이다.
           ================================================================= */
        private static final int MAX_HTML_CHARS = 24 * 1024 * 1024;
        private final StringBuilder htmlBuffer = new StringBuilder();
        private boolean htmlReceiving = false;
        private String htmlFileName = "지온사주_책장.html";
        private String htmlToken = "";

        @JavascriptInterface
        public synchronized void htmlBegin(String name, String tok) {
            htmlBuffer.setLength(0);
            htmlReceiving = false;
            htmlFileName = sanitizeHtmlFileName(name);
            htmlToken = tok == null ? "" : tok;
            if (!fromHome()) {
                // 지온사주 페이지가 아니면 받지 않는다(htmlEnd 가 실패로 알린다).
                return;
            }
            try {
                htmlBuffer.ensureCapacity(2 * 1024 * 1024);
            } catch (OutOfMemoryError ignored) {
            }
            htmlReceiving = true;
        }

        @JavascriptInterface
        public synchronized void htmlChunk(String chunk) {
            if (chunk == null || !htmlReceiving) return;
            if (htmlBuffer.length() + chunk.length() > MAX_HTML_CHARS) {
                // 한도를 넘으면 이번 전송은 통째로 버린다(잘린 파일을 저장하지 않는다).
                htmlReceiving = false;
                htmlBuffer.setLength(0);
                return;
            }
            htmlBuffer.append(chunk);
        }

        @JavascriptInterface
        public void htmlEnd(String tok) {
            final String fName, fToken, html;
            final boolean fReady;
            synchronized (this) {
                fReady = htmlReceiving;
                fName = htmlFileName;
                fToken = (tok == null || tok.isEmpty()) ? htmlToken : tok;
                html = fReady ? htmlBuffer.toString() : "";
                htmlBuffer.setLength(0);
                htmlReceiving = false;
                htmlFileName = "지온사주_책장.html";
                htmlToken = "";
            }
            deliverHtml(fReady, html, fName, fToken);
        }

        @JavascriptInterface
        public void saveHtml(String name, String content) {
            final String fName = sanitizeHtmlFileName(name);
            if (!fromHome()) {
                runOnUiThread(() -> notifyHtmlJs("", false,
                        "책장 파일을 저장하지 못했습니다. 지온사주 페이지를 새로 열고 다시 눌러 주세요.", fName));
                return;
            }
            deliverHtml(content != null, content == null ? "" : content, fName, "");
        }

        @JavascriptInterface
        public void fileBegin(String name, String tok) {
            htmlBegin(name, tok);
        }

        @JavascriptInterface
        public void fileChunk(String chunk) {
            htmlChunk(chunk);
        }

        @JavascriptInterface
        public void fileEnd(String tok) {
            htmlEnd(tok);
        }

        private void deliverHtml(final boolean ready, final String html, final String fName, final String fToken) {
            if (!ready) {
                runOnUiThread(() -> notifyHtmlJs(fToken, false,
                        "책장 파일을 저장하지 못했습니다. 지온사주 페이지를 새로 열고 다시 눌러 주세요.", fName));
                return;
            }
            new Thread(() -> {
                boolean ok = false;
                String message;
                try {
                    String head = html.length() > 4096 ? html.substring(0, 4096) : html;
                    String low = head.toLowerCase(Locale.ROOT);
                    if (!low.contains("<!doctype html") && !low.contains("<html")) {
                        throw new IllegalArgumentException("not html");
                    }
                    byte[] bytes = html.getBytes(StandardCharsets.UTF_8);
                    SavedHtml saved = saveHtmlToDownloads(bytes, fName);
                    message = "책장 파일을 저장했습니다 — " + saved.where;
                    ok = true;
                    showHtmlSavedDialog(saved.where, saved.uri, fName);
                } catch (Exception e) {
                    message = "책장 파일을 저장하지 못했습니다 — 저장 공간을 확인하고 다시 눌러 주세요.";
                }
                final boolean fOk = ok;
                final String fMsg = message;
                runOnUiThread(() -> notifyHtmlJs(fToken, fOk, fMsg, fName));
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

    private void notifyHtmlJs(String token, boolean ok, String message, String fileName) {
        if (webView == null) return;
        try {
            String js = "window.JBSave&&window.JBSave.onNativeResult&&window.JBSave.onNativeResult("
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

    /** v1.5 — 책장 .html 파일 이름: 위험 문자를 _ 로 바꾸고 확장자를 .html 로 맞춘다. */
    private static String sanitizeHtmlFileName(String name) {
        String n = name == null ? "" : name;
        n = n.replaceAll("[\\\\/:*?\"<>|\\r\\n\\t]+", "_").trim();
        String low = n.toLowerCase(Locale.ROOT);
        boolean hasExt = low.endsWith(".html") || low.endsWith(".htm");
        if (hasExt) n = n.substring(0, n.length() - (low.endsWith(".html") ? 5 : 4));
        if (n.length() > 90) n = n.substring(0, 90);
        if (n.isEmpty()) n = "지온사주_책장";
        return n + ".html";
    }

    private static final class SavedHtml {
        String where;
        Uri uri;
    }

    /** v1.5 — 폰의 다운로드 폴더에 책장 .html 을 text/html 로 저장하고, 저장 위치·바로 열기용 URI 를 돌려준다. */
    private SavedHtml saveHtmlToDownloads(byte[] data, String fileName) throws Exception {
        SavedHtml out = new SavedHtml();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContentResolver resolver = getContentResolver();
            ContentValues values = new ContentValues();
            values.put(MediaStore.Downloads.DISPLAY_NAME, fileName);
            values.put(MediaStore.Downloads.MIME_TYPE, "text/html");
            values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            values.put(MediaStore.Downloads.IS_PENDING, 1);
            Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri == null) throw new IllegalStateException("insert failed");
            try (OutputStream os = resolver.openOutputStream(uri)) {
                if (os == null) throw new IllegalStateException("open failed");
                os.write(data);
                os.flush();
            }
            values.clear();
            values.put(MediaStore.Downloads.IS_PENDING, 0);
            resolver.update(uri, values, null, null);
            out.where = "다운로드/" + fileName;
            out.uri = uri;
            return out;
        }
        // 안드로이드 9 이하: 앱 전용 다운로드 폴더(권한 없이 저장 가능)
        File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (dir == null) dir = new File(getFilesDir(), "Download");
        if (!dir.exists()) //noinspection ResultOfMethodCallIgnored
            dir.mkdirs();
        File file = new File(dir, fileName);
        try (FileOutputStream fos = new FileOutputStream(file)) {
            fos.write(data);
            fos.flush();
        }
        out.where = file.getAbsolutePath();
        // 바로 열기용: 캐시 폴더에 같은 파일을 두고 ReportFileProvider(content://) 로 읽게 한다.
        try {
            File cdir = new File(getCacheDir(), "report");
            if (!cdir.exists()) //noinspection ResultOfMethodCallIgnored
                cdir.mkdirs();
            File cf = new File(cdir, fileName);
            try (FileOutputStream cfos = new FileOutputStream(cf)) {
                cfos.write(data);
                cfos.flush();
            }
            out.uri = ReportFileProvider.uriFor(fileName);
        } catch (Exception ignored) {
        }
        return out;
    }

    /** 저장한 책장 .html 을 바로 열어 볼지 묻는 창(토스트만 띄우고 끝내지 않는다). */
    private void showHtmlSavedDialog(final String where, final Uri uri, final String fileName) {
        runOnUiThread(() -> {
            try {
                if (isFinishing() || isDestroyed()) return;
                AlertDialog.Builder b = new AlertDialog.Builder(MainActivity.this);
                b.setTitle("책장 파일을 저장했습니다");
                b.setMessage(where + "\n\n지금 열어서 확인해 볼까요?\n카톡으로 보내실 때는 파일 앱 > 다운로드에서 이 파일을 찾아 첨부해 주세요.");
                b.setPositiveButton("바로 열기", (d, w) -> openSavedHtml(uri, fileName));
                b.setNegativeButton("닫기", null);
                b.show();
            } catch (Exception ignored) {
            }
        });
    }

    /** 저장한 책장 .html 을 브라우저 등 외부 앱으로 연다(선택 창). */
    private void openSavedHtml(Uri uri, String fileName) {
        if (uri == null) {
            toast("열 수 있는 앱이 없습니다 — 파일 앱 > 다운로드에서 눌러 열어 주세요");
            return;
        }
        try {
            Intent view = new Intent(Intent.ACTION_VIEW);
            view.setDataAndType(uri, "text/html");
            view.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            view.setClipData(ClipData.newUri(getContentResolver(), fileName, uri));
            Intent chooser = Intent.createChooser(view, "책장 파일 열기");
            chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            chooser.setClipData(ClipData.newUri(getContentResolver(), fileName, uri));
            startActivity(chooser);
        } catch (ActivityNotFoundException e) {
            toast("열 수 있는 앱이 없습니다 — 파일 앱 > 다운로드에서 눌러 열어 주세요");
        } catch (Exception e) {
            toast("열 수 있는 앱이 없습니다 — 파일 앱 > 다운로드에서 눌러 열어 주세요");
        }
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
                // Android 11+ 에서는 선택 창(chooser)에도 권한 플래그와 같은 ClipData 를 실어 줘야
                // 고른 앱(카카오톡 등)에 임시 읽기 권한이 확실히 전달된다.
                chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                chooser.setClipData(ClipData.newUri(getContentResolver(), fileName, uri));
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
