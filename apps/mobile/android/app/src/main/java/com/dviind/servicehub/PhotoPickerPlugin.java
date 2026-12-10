package com.dviind.servicehub;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.ApplicationInfo;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.provider.MediaStore;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 홈 배경 이미지를 두 앱 가운데 하나로 고른다(웹의 DecorMenu) — 휴대폰 제조사의 갤러리 앱(삼성 갤러리 등)과 Google 포토.
 * 웹의 input type=file 은 WebView 가 고르는 화면을 정하고, 시스템 사진 고르기도 Google 포토가 있으면 그 사진을 보여 줘 둘 다 Google 포토로 보인다.
 * 고른 이미지는 content URI 로 돌려주고, 웹은 Capacitor.convertFileSrc 주소(_capacitor_content_)로 읽는다
 */
@CapacitorPlugin(name = "PhotoPicker")
public class PhotoPickerPlugin extends Plugin {

    static final String GOOGLE_PHOTOS = "com.google.android.apps.photos";
    static final String SAMSUNG_GALLERY = "com.sec.android.gallery3d";

    /** 깔려 있는 쪽만 true — 웹이 없는 쪽을 감춘다(AndroidManifest 의 queries 에 적어야 보인다). gallery 는 1.5.1 부터 있다 */
    @PluginMethod
    public void sources(PluginCall call) {
        JSObject res = new JSObject();
        res.put("gallery", gallery() != null);
        res.put("googlePhotos", googlePhotos() != null);
        call.resolve(res);
    }

    /** from: 'gallery' · 'googlePhotos'. 고르면 { uri }, 닫으면 {}. 그 앱이 없으면 NOT_INSTALLED, 골랐다는데 content 주소가 없으면 NO_IMAGE */
    @PluginMethod
    public void pick(PluginCall call) {
        Intent intent = "googlePhotos".equals(call.getString("from")) ? googlePhotos() : gallery();
        if (intent == null) {
            call.reject("고를 앱이 없다", "NOT_INSTALLED");
            return;
        }
        startActivityForResult(call, intent, "picked");
    }

    @ActivityCallback
    private void picked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK) {
            call.resolve(new JSObject());
            return;
        }
        Uri uri = result.getData() == null ? null : result.getData().getData();
        // 웹은 content 주소만 읽는다(_capacitor_content_) — file 주소는 앱의 파일을 내보일 수 있어 받지 않는다.
        // 골랐는데 주소가 없으면(일부 삼성 기기의 PICK 보고) 닫은 것과 갈라 웹이 다시 고르라고 안내한다
        if (uri == null || !"content".equals(uri.getScheme())) {
            call.reject("고른 이미지를 받지 못했다", "NO_IMAGE");
            return;
        }
        JSObject res = new JSObject();
        res.put("uri", uri.toString());
        call.resolve(res);
    }

    /** Google 포토의 이미지 고르기 화면. 깔려 있지 않으면 null */
    private Intent googlePhotos() {
        Intent intent = new Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE).setPackage(GOOGLE_PHOTOS);
        return intent.resolveActivity(getContext().getPackageManager()) == null ? null : intent;
    }

    /**
     * 이미지 고르기(ACTION_PICK, MediaStore 이미지)를 받는 Google 포토 밖의 갤러리 앱 — 삼성 갤러리, 다른 기기에 든 앱(제조사 갤러리), 사용자가 깐 첫 앱 차례.
     * 그런 앱이 없으면(Pixel 처럼 Google 포토뿐인 기기) null
     */
    private Intent gallery() {
        // 표준 형태(data = 이미지 모음) — 삼성 갤러리가 결과를 돌려주는 흔한 경로다
        Intent intent = new Intent(Intent.ACTION_PICK, MediaStore.Images.Media.EXTERNAL_CONTENT_URI);
        ActivityInfo found = null;
        for (ResolveInfo r : getContext().getPackageManager().queryIntentActivities(intent, 0)) {
            ActivityInfo a = r.activityInfo;
            if (GOOGLE_PHOTOS.equals(a.packageName)) continue;
            if (found == null || rank(a) > rank(found)) found = a;
        }
        if (found != null) return intent.setClassName(found.packageName, found.name);
        // 삼성 갤러리가 이미지 고르기를 GET_CONTENT 로만 받는 판이어도 놓치지 않게
        Intent content = new Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE).setPackage(SAMSUNG_GALLERY);
        return content.resolveActivity(getContext().getPackageManager()) == null ? null : content;
    }

    private static int rank(ActivityInfo a) {
        if (SAMSUNG_GALLERY.equals(a.packageName)) return 2;
        return (a.applicationInfo.flags & ApplicationInfo.FLAG_SYSTEM) != 0 ? 1 : 0;
    }
}
