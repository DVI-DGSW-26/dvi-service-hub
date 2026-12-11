package com.dviind.servicehub;

import android.os.Bundle;
import android.view.View;
import android.webkit.CookieManager;
import com.getcapacitor.BridgeActivity;

/** 배포된 허브를 띄우는 껍데기(ADR 0007). WebView 에 거는 설정은 하나씩 자기 파일에 둔다 */
public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(EdgeToEdge.class);
        registerPlugin(HubThemePlugin.class);
        registerPlugin(IntentLinks.class);
        registerPlugin(AppUpdatePlugin.class);
        registerPlugin(PhotoPickerPlugin.class);
        registerPlugin(AppLogin.class);
        super.onCreate(savedInstanceState);
        // 끝에서 더 끌면 화면이 고무처럼 늘었다 줄던 안드로이드 늘림 효과를 끈다 — 웹의 overscroll-behavior: none 은 WebView 자신의 효과에 닿지 않았다
        getBridge().getWebView().setOverScrollMode(View.OVER_SCROLL_NEVER);
    }

    @Override
    public void onPause() {
        super.onPause();
        // WebView 는 쿠키를 늦게 디스크에 쓴다. 업데이트 · 시스템이 앱을 닫으면 방금 갱신한 refresh token 대신 이미 쓴 것이 남아
        // Keycloak 이 재사용으로 보고 세션을 끊는다
        CookieManager.getInstance().flush();
    }
}
