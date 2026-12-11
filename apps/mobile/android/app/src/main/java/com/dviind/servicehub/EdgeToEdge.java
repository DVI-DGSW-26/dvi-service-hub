package com.dviind.servicehub;

import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.WebViewListener;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;

/**
 * 허브를 WebView 판과 상관없이 늘 상태 표시줄 · 아래 내비 바 뒤까지 그리고, 웹이 비워 둘 바 높이를 CSS 변수(--safe-area-inset-*)로 넘긴다.
 * Capacitor SystemBars 는 WebView 140 아래에서 바 뒤로 그리지 않고 창에 여백을 줬는데, 그 여백이 앱을 쓰는 중에 사라져 상단 바가
 * 상태 표시줄과 겹쳤다(2026-12-03, WebView 133). 그때도 웹의 env(safe-area-inset-top) 은 0 이었고, 새로 고침 뒤에는 여백이 있는데도
 * 카메라 구멍 높이(51px)가 잡혀 빈 띠가 생겼다. 그래서 capacitor.config 에서 SystemBars 의 바 처리를 끄고 이 한 길로 그린다(ADR 0007).
 * 키보드가 뜨면 그 높이만큼만 창 아래를 비운다 — Capacitor 가 하던 것.
 * 좌우(가로 화면의 옆 내비 바 · 카메라 구멍)도 바 뒤까지 그리고 너비를 넘긴다. 예전에는 창이 좌우를 비워 그 띠가 창 바탕색으로 보였는데,
 * 허브 바탕과 색이 달랐고(다크 · 배경 이미지) 새로 고침 뒤에는 비움이 풀려 내용이 내비 바 밑으로 들어갔다(2026-12-11, WebView 133)
 */
@CapacitorPlugin(name = "EdgeToEdge")
public class EdgeToEdge extends Plugin {

    private static final int BARS = WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout();

    private WebViewListener pageListener;

    @Override
    public void load() {
        ViewCompat.setOnApplyWindowInsetsListener(getActivity().getWindow().getDecorView(), (v, insets) -> {
            boolean keyboard = insets.isVisible(WindowInsetsCompat.Type.ime());
            Insets bars = insets.getInsets(BARS);
            v.setPadding(0, 0, 0, keyboard ? insets.getInsets(WindowInsetsCompat.Type.ime()).bottom : 0);
            inject(insets);
            return insets;
        });
    }

    @Override
    protected void handleOnStart() {
        super.handleOnStart();
        if (pageListener != null) return;
        // 새 문서는 변수가 비어 있다 — 바가 그대로라 위 리스너가 다시 불리지 않으니 문서가 바뀔 때마다 지금 값을 넣는다.
        // load() 에서 걸면 Bridge.Builder 가 그 뒤에 목록을 갈아 끼워 사라진다(Capacitor SystemBars 도 여기서 건다)
        pageListener = new WebViewListener() {
            @Override
            public void onPageCommitVisible(WebView view, String url) {
                WindowInsetsCompat insets = ViewCompat.getRootWindowInsets(getActivity().getWindow().getDecorView());
                if (insets != null) inject(insets);
            }
        };
        getBridge().addWebViewListener(pageListener);
    }

    private void inject(WindowInsetsCompat insets) {
        Insets bars = insets.getInsets(BARS);
        // 키보드가 떠 있으면 창 아래를 이미 비웠으니 내비 바 몫은 0
        int bottom = insets.isVisible(WindowInsetsCompat.Type.ime()) ? 0 : bars.bottom;
        float d = getActivity().getResources().getDisplayMetrics().density;
        String js = String.format(
            Locale.US,
            "(s=>{s.setProperty('--safe-area-inset-top','%.1fpx');s.setProperty('--safe-area-inset-right','%.1fpx');" +
            "s.setProperty('--safe-area-inset-bottom','%.1fpx');s.setProperty('--safe-area-inset-left','%.1fpx')})(document.documentElement.style)",
            bars.top / d,
            bars.right / d,
            bottom / d,
            bars.left / d
        );
        getBridge().executeOnMainThread(() -> getBridge().getWebView().evaluateJavascript(js, null));
    }
}
