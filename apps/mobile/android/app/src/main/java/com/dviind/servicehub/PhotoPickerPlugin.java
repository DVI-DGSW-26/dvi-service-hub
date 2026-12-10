package com.dviind.servicehub;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import androidx.activity.result.PickVisualMediaRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 홈 배경 이미지를 두 갈래로 고른다(웹의 DecorMenu) — 시스템 사진 고르기(OS 갤러리)와 Google 포토 앱.
 * 웹의 input type=file 은 WebView 가 고르는 화면을 정해 사용자가 고를 수 없다.
 * 고른 이미지는 content URI 로 돌려주고, 웹은 Capacitor.convertFileSrc 주소(_capacitor_content_)로 읽는다
 */
@CapacitorPlugin(name = "PhotoPicker")
public class PhotoPickerPlugin extends Plugin {

    static final String GOOGLE_PHOTOS = "com.google.android.apps.photos";

    /** Google 포토가 깔려 있는지 — 없으면 웹이 그 버튼을 감춘다(AndroidManifest 의 queries 에 패키지를 적어야 보인다) */
    @PluginMethod
    public void sources(PluginCall call) {
        JSObject res = new JSObject();
        res.put("googlePhotos", googlePhotos() != null);
        call.resolve(res);
    }

    /** from: 'gallery'(시스템 사진 고르기) · 'googlePhotos'. 고르면 { uri }, 닫으면 {} */
    @PluginMethod
    public void pick(PluginCall call) {
        Intent intent;
        if ("googlePhotos".equals(call.getString("from"))) {
            intent = googlePhotos();
            if (intent == null) {
                call.reject("Google 포토가 없다", "NOT_INSTALLED");
                return;
            }
        } else {
            // Android 13+ 와 Play 서비스로 받은 기기는 시스템 사진 고르기, 그 밖은 문서 고르기로 — androidx 가 고른다
            intent = new ActivityResultContracts.PickVisualMedia().createIntent(
                    getContext(),
                    new PickVisualMediaRequest.Builder().setMediaType(ActivityResultContracts.PickVisualMedia.ImageOnly.INSTANCE).build());
        }
        startActivityForResult(call, intent, "picked");
    }

    @ActivityCallback
    private void picked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri uri = result.getResultCode() == Activity.RESULT_OK && result.getData() != null ? result.getData().getData() : null;
        JSObject res = new JSObject();
        // 웹은 content 주소만 읽는다(_capacitor_content_) — file 주소는 앱의 파일을 내보일 수 있어 받지 않는다
        if (uri != null && "content".equals(uri.getScheme())) res.put("uri", uri.toString());
        call.resolve(res);
    }

    /** Google 포토의 이미지 고르기 화면. 깔려 있지 않으면 null */
    private Intent googlePhotos() {
        Intent intent = new Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE).setPackage(GOOGLE_PHOTOS);
        PackageManager pm = getContext().getPackageManager();
        return intent.resolveActivity(pm) == null ? null : intent;
    }
}
