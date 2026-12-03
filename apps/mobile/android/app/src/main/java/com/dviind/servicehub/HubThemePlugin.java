package com.dviind.servicehub;

import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 상태 표시줄 · 아래 내비 바 바탕을 허브 테마 색으로 칠한다 — 웹(usePortalTheme)이 테마를 바꿀 때 부른다.
 * 앱은 늘 바 뒤까지 그려(EdgeToEdge) 허브가 그려지면 이 색은 가려지고, 그 전과 키보드 아래에서만 보인다.
 * 예전 앱(Capacitor 가 WebView 140 아래에서 창에 여백을 주던 때)은 이 색이 바 바탕이었다.
 * Capacitor SystemBars 는 아이콘 색을 바꿀 때마다(화면 설정이 바뀔 때도) 창 색을 기본값으로 되돌린다 — 그 뒤에 다시 칠한다
 */
@CapacitorPlugin(name = "HubTheme")
public class HubThemePlugin extends Plugin {

    private Integer color;

    @PluginMethod
    public void setBackground(PluginCall call) {
        try {
            color = Color.parseColor(call.getString("color", ""));
        } catch (IllegalArgumentException e) {
            call.reject("color 는 #rrggbb 여야 한다");
            return;
        }
        getBridge().executeOnMainThread(() -> {
            paint();
            call.resolve();
        });
    }

    @Override
    protected void handleOnConfigurationChanged(Configuration newConfig) {
        super.handleOnConfigurationChanged(newConfig);
        // SystemBars 도 같은 때 창 색을 되돌린다 — 어느 쪽이 먼저 불릴지 몰라 한 번 미뤄 그 뒤에 칠한다
        getActivity().getWindow().getDecorView().post(this::paint);
    }

    private void paint() {
        // 창 바탕으로 칠한다 — Android 15+ 는 이 색으로 3버튼 내비 바를 칠하고 밝기로 아이콘 색을 정한다(DecorView.setWindowBackground).
        // 뷰 바탕만 칠하면 바 · 아이콘이 테마 바탕(휴대폰 라이트면 흰색)에 남는다(S26)
        if (color != null) getActivity().getWindow().setBackgroundDrawable(new ColorDrawable(color));
    }
}
