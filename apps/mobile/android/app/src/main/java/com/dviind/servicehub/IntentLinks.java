package com.dviind.servicehub;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.net.URISyntaxException;

/**
 * 웹의 intent:// 링크(빠른 바로가기의 플로우 · Gmail 앱 열기)를 Chrome 처럼 연다 — Capacitor 는 그 스킴을 몰라 아무 일도 안 한다.
 * 그 주소를 받는 화면이 없으면 package 앱의 첫 화면을, 앱도 없으면 S.browser_fallback_url(웹 주소)을 Custom Tab 으로 연다.
 * Chrome 과 같이 컴포넌트 · 셀렉터를 지우고 BROWSABLE 만 열게 해, 링크가 이 앱이나 다른 앱의 내부 화면을 부르지 못하게 한다.
 * URI 권한 플래그도 지우고 content · file 주소는 열지 않는다 — 링크가 이 앱의 FileProvider 읽기 권한을 다른 앱에 넘기지 못하게
 */
@CapacitorPlugin(name = "IntentLinks")
public class IntentLinks extends Plugin {

    @Override
    public Boolean shouldOverrideLoad(Uri url) {
        if (!"intent".equals(url.getScheme())) return null;
        Intent intent;
        try {
            intent = Intent.parseUri(url.toString(), Intent.URI_INTENT_SCHEME);
        } catch (URISyntaxException e) {
            return true;
        }
        intent.addCategory(Intent.CATEGORY_BROWSABLE);
        intent.setComponent(null);
        intent.setSelector(null);
        intent.setFlags(intent.getFlags() & ~(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION));
        String scheme = intent.getScheme();
        if ("content".equals(scheme) || "file".equals(scheme)) return true;
        if (open(intent)) return true;
        // 그 스킴을 받는 화면이 없어도 앱이 깔려 있으면 앱의 첫 화면을 연다 — 플로우 앱은 flownew 를 받지 않아 웹으로 갔다(S26)
        String pkg = intent.getPackage();
        Intent launch = pkg == null ? null : getContext().getPackageManager().getLaunchIntentForPackage(pkg);
        if (launch != null && open(launch)) return true;
        String fallback = intent.getStringExtra("browser_fallback_url");
        if (fallback != null && fallback.startsWith("https://")) open(AppLogin.tab(Uri.parse(fallback)));
        return true;
    }

    /** 받을 화면이 없으면 false. 그 밖의 실패는 열린 것으로 친다(다음 수단으로 넘기지 않고 버린다) */
    private boolean open(Intent intent) {
        try {
            getActivity().startActivity(intent);
        } catch (ActivityNotFoundException e) {
            return false;
        } catch (RuntimeException e) {
            // file:// (FileUriExposedException) · 권한이 막힌 대상(SecurityException) — 못 여는 링크로 앱이 죽지 않게 버린다
        }
        return true;
    }
}
