package com.dviind.servicehub;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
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
import java.util.HashSet;
import java.util.Set;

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
        try {
            startActivityForResult(call, intent, "picked");
        } catch (RuntimeException e) {
            // 찾은 뒤 사라졌거나 막힌 액티비티(ActivityNotFoundException · SecurityException) — 잡지 않으면 앱이 꺼진다
            call.reject("고를 앱을 열지 못했다", "NOT_INSTALLED");
        }
    }

    @ActivityCallback
    private void picked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK) {
            call.resolve(new JSObject());
            return;
        }
        Intent data = result.getData();
        Uri uri = data == null ? null : data.getData();
        // data 없이 ClipData 로만 돌려주는 앱도 있다
        ClipData clip = data == null ? null : data.getClipData();
        if (uri == null && clip != null && clip.getItemCount() > 0) uri = clip.getItemAt(0).getUri();
        // 웹은 content 주소만 읽는다(_capacitor_content_) — file 주소는 앱의 파일을 내보일 수 있어 받지 않는다.
        // 골랐는데 주소가 없으면(일부 삼성 기기의 PICK 보고) 닫은 것과 갈라 웹이 다른 길로 고르라고 안내한다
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
     * 휴대폰에 미리 깔린 갤러리 앱 — 이미지 고르기(ACTION_PICK)를 받는 앱 가운데 rank 가 가장 높은 것. 없으면(Pixel 처럼 Google 포토뿐인 기기) null.
     * 표준 형태(data = MediaStore 이미지 모음)로 먼저 찾는다 — 삼성 갤러리가 결과를 돌려주는 흔한 경로다. 그것을 받지 않는 갤러리는 image/* 로 다시 찾는다
     */
    private Intent gallery() {
        PackageManager pm = getContext().getPackageManager();
        Set<String> galleries = new HashSet<>();
        for (ResolveInfo r : pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_GALLERY), 0)) {
            galleries.add(r.activityInfo.packageName);
        }
        Intent[] forms = {
            new Intent(Intent.ACTION_PICK, MediaStore.Images.Media.EXTERNAL_CONTENT_URI),
            new Intent(Intent.ACTION_PICK).setType("image/*"),
        };
        for (Intent intent : forms) {
            ActivityInfo found = null;
            int best = 0;
            for (ResolveInfo r : pm.queryIntentActivities(intent, 0)) {
                ActivityInfo a = r.activityInfo;
                int rank = rank(a.packageName, preinstalled(a.applicationInfo), galleries.contains(a.packageName));
                if (rank > best) {
                    best = rank;
                    found = a;
                }
            }
            if (found != null) return intent.setClassName(found.packageName, found.name);
        }
        // 삼성 갤러리가 이미지 고르기를 GET_CONTENT 로만 받는 판이어도 놓치지 않게.
        // shortcut: 어느 판이 PICK 을 받는지 아직 모른다(에뮬레이터에는 삼성 갤러리가 없다) — S26 실기기에서 PICK 으로 열리는 것을 확인하면 지운다
        Intent content = new Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE).setPackage(SAMSUNG_GALLERY);
        return content.resolveActivity(pm) == null ? null : content;
    }

    private static boolean preinstalled(ApplicationInfo info) {
        return (info.flags & (ApplicationInfo.FLAG_SYSTEM | ApplicationInfo.FLAG_UPDATED_SYSTEM_APP)) != 0;
    }

    /**
     * 갤러리로 칠 앱의 차례. 0 이면 치지 않는다 — Google 포토(따로 고른다), 사용자가 깐 앱, 갤러리 앱이 아닌 것(미리 깔린 파일 관리자도).
     * '갤러리'를 눌렀는데 파일 관리자가 뜨면 안 된다 — 제조사 갤러리가 없으면 갤러리 갈래를 감춘다. 미리 깔린 앱 가운데 삼성 갤러리 > 갤러리 앱(CATEGORY_APP_GALLERY)
     */
    static int rank(String pkg, boolean preinstalled, boolean gallery) {
        if (GOOGLE_PHOTOS.equals(pkg) || !preinstalled) return 0;
        if (SAMSUNG_GALLERY.equals(pkg)) return 3;
        return gallery ? 2 : 0;
    }
}
