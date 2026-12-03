package com.dviind.servicehub;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.CookieManager;
import android.webkit.WebView;
import com.getcapacitor.Plugin;
import com.getcapacitor.WebViewListener;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;

/**
 * 통합 로그인을 Custom Tab(Chrome)에서 한다 — Google 은 WebView 의 Google 로그인을 막는다(400 invalid_request).
 * 허브 로그인(/api/auth/login)으로 가는 이동을 가로채 Custom Tab 으로 열고, 끝나면 허브가 App Link(https://허브/api/auth/return?ticket=)로
 * 로그인 쿠키를 담은 티켓을 넘긴다(옛 앱은 com.dviind.servicehub://auth). 그 티켓과 여기서 만든 verifier 를 WebView 로 /api/auth/app 에 내면 WebView 가 쿠키를 받는다
 * (apps/web/lib/session.ts 의 sealTicket). 통합 로그인 세션이 Chrome 에 있어 계정 콘솔(설정의 로그인 수단)도 Custom Tab 으로 연다.
 * 다른 사내 서비스 · 바깥 링크도 시스템 브라우저 대신 Custom Tab 으로 — 앱 위에 떠서 닫으면 돌아오고, 그 통합 로그인 세션을 같이 쓴다
 */
@CapacitorPlugin(name = "AppLogin")
public class AppLogin extends Plugin {

    private static final String HUB_HOST = "service-hub.dvi-ind.com";
    /** apps/web/lib/session.ts 의 APP_LINK */
    private static final String RETURN_PATH = "/api/auth/return";
    /** apps/web/lib/session.ts 의 APP_LOGOUT_STATE */
    private static final String LOGOUT_STATE = "app-logout";
    private static final int B64 = Base64.URL_SAFE | Base64.NO_PADDING | Base64.NO_WRAP;

    /** 진행 중인 로그인의 verifier. 앱이 그사이 닫혔으면 사라지지만, 다시 열 때 허브가 로그인을 새로 시작한다 */
    private String verifier;
    /** Custom Tab 을 열어 두었다 — 티켓 없이 돌아오면 닫은 것이다 */
    private boolean waiting;
    /** 로그인 창을 닫았고 허브 화면이 없다 — 허브가 뜰 때까지 오류 화면 대신 로그인 안내를 띄운다 */
    private boolean loginNeeded;
    /** 마지막으로 다 뜬 화면 주소 */
    private String loaded;

    private final WebViewListener pages = new WebViewListener() {
        @Override
        public void onPageLoaded(WebView webView) {
            loaded = webView.getUrl();
            if (isHub(loaded)) loginNeeded = false;
            // 가로챈 이동을 Capacitor 가 오류로 보고 띄운 오류 화면 — 앱이 돌아온 뒤에 늦게 와 로그인 안내를 덮는다
            else if (loginNeeded && getBridge().getErrorUrl().equals(loaded)) showLoginNeeded(webView);
        }
    };

    @Override
    protected void handleOnStart() {
        // load() 에서 걸면 Capacitor 가 그 뒤 듣는 목록을 통째로 바꿔 빠진다
        getBridge().removeWebViewListener(pages);
        getBridge().addWebViewListener(pages);
    }

    @Override
    public Boolean shouldOverrideLoad(Uri url) {
        String host = url.getHost();
        String path = url.getPath() == null ? "" : url.getPath();
        if (HUB_HOST.equals(host) && path.equals("/api/auth/login")) {
            verifier = Base64.encodeToString(random(32), B64);
            // link=1: 티켓을 App Link(RETURN_PATH)로 받는다 — 다른 앱이 가로챌 수 있는 옛 앱 주소 대신
            openTab(url.buildUpon().appendQueryParameter("app", s256(verifier)).appendQueryParameter("link", "1").build(), true);
            return true;
        }
        if ("api.dvi-ind.com".equals(host) && path.contains("/account")) {
            openTab(url, false);
            return true;
        }
        // 통합 로그아웃(/api/auth/logout 이 보낸 end_session) — 통합 로그인 세션은 Custom Tab(Chrome)에 있어 WebView 에서 끝내면 남는다.
        // Custom Tab 에서 끝내고, 돌아올 때 허브가 App Link 로 앱에 넘기도록 state 를 붙인다(apps/web/lib/session.ts 의 APP_LOGOUT_STATE).
        // WebView 쪽은 쿠키를 지우고 로그인 안내를 띄운다
        if ("api.dvi-ind.com".equals(host) && path.endsWith("/protocol/openid-connect/logout")) {
            CookieManager cookies = CookieManager.getInstance();
            cookies.removeAllCookies(null);
            cookies.flush();
            verifier = null;
            showLoginNeeded(getBridge().getWebView());
            openTab(url.buildUpon().appendQueryParameter("state", LOGOUT_STATE).build(), false);
            return true;
        }
        // 허브 · 통합 로그인(위에서 가로채지 않은 이동은 앱 안에서) · 앱의 오류 화면(localhost) 밖의 웹 주소
        boolean web = "https".equals(url.getScheme()) || "http".equals(url.getScheme());
        if (web && !HUB_HOST.equals(host) && !appHost().equals(host) && !"api.dvi-ind.com".equals(host) && !"localhost".equals(host)) {
            openTab(url, false);
            return true;
        }
        return null;
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        Uri data = intent.getData();
        if (data == null || !(isAppLink(data) || ("com.dviind.servicehub".equals(data.getScheme()) && "auth".equals(data.getHost())))) return;
        waiting = false;
        // 로그아웃을 마친 Custom Tab — 로그인 안내는 로그아웃을 열 때 이미 띄웠다
        if ("1".equals(data.getQueryParameter("logout"))) return;
        String ticket = data.getQueryParameter("ticket");
        WebView webView = getBridge().getWebView();
        if (ticket == null || verifier == null) {
            showLoginNeeded(webView);
            return;
        }
        String body = "ticket=" + Uri.encode(ticket) + "&verifier=" + Uri.encode(verifier);
        verifier = null;
        webView.postUrl("https://" + HUB_HOST + "/api/auth/app", body.getBytes(StandardCharsets.UTF_8));
    }

    @Override
    protected void handleOnResume() {
        if (!waiting) return;
        waiting = false;
        // 로그인을 마쳤으면 handleOnNewIntent 가 먼저 와 waiting 이 꺼져 있다. 보던 허브 화면이 있으면 그대로 둔다
        if (isHub(loaded)) return;
        showLoginNeeded(getBridge().getWebView());
    }

    /**
     * 앱이 띄운 허브의 주소. 운영은 HUB_HOST 이고, pnpm run:mock 은 PC 의 목업(127.0.0.1)이다 — 그 주소를 바깥 링크로 보면
     * 새로 고침(첫 화면 파일 실패 뒤 등)이 Custom Tab 으로 열린다
     */
    private String appHost() {
        String host = Uri.parse(getBridge().getAppUrl()).getHost();
        return host == null ? HUB_HOST : host;
    }

    /** 허브 화면(운영 또는 run:mock 의 목업)이 떠 있다 */
    private boolean isHub(String url) {
        if (url == null) return false;
        String host = Uri.parse(url).getHost();
        return HUB_HOST.equals(host) || appHost().equals(host);
    }

    /** 로그인을 마친 허브가 티켓을 넘기는 App Link(AndroidManifest 의 autoVerify filter) */
    private static boolean isAppLink(Uri data) {
        return "https".equals(data.getScheme()) && HUB_HOST.equals(data.getHost()) && RETURN_PATH.equals(data.getPath());
    }

    /** 앱의 오류 화면(www/index.html)을 로그인 안내로 — 버튼을 누르면 허브를 다시 열어 로그인이 다시 시작된다 */
    private void showLoginNeeded(WebView webView) {
        // 떠 있던 허브 화면을 떠나며 Capacitor 가 오류 화면(#login 없이)을 늦게 띄워 이 안내를 덮을 수 있다 — 허브가 다시 뜰 때까지 다시 바꾼다(pages)
        loginNeeded = true;
        webView.loadUrl(getBridge().getErrorUrl() + "#login");
    }

    /** login 이면 닫고 돌아왔을 때 로그인 안내를 띄울 수 있게 기다린다 */
    private void openTab(Uri url, boolean login) {
        try {
            getActivity().startActivity(tab(url));
            waiting = login;
        } catch (ActivityNotFoundException e) {
            // 브라우저가 없다 — 로그인이면 할 수 없어 안내만 한다
            if (login) showLoginNeeded(getBridge().getWebView());
        }
    }

    /** url 을 Custom Tab 으로 여는 Intent */
    static Intent tab(Uri url) {
        Intent intent = new Intent(Intent.ACTION_VIEW, url);
        // 이 값이 있으면 브라우저가 Custom Tab 으로 연다 — androidx.browser 의 CustomTabsIntent 가 붙이는 것과 같다
        Bundle extras = new Bundle();
        extras.putBinder("android.support.customtabs.extra.SESSION", null);
        intent.putExtras(extras);
        return intent;
    }

    private static byte[] random(int n) {
        byte[] b = new byte[n];
        new SecureRandom().nextBytes(b);
        return b;
    }

    private static String s256(String s) {
        try {
            return Base64.encodeToString(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.US_ASCII)), B64);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e); // Android 는 SHA-256 을 늘 갖고 있다
        }
    }
}
