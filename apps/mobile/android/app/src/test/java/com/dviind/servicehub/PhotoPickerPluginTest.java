package com.dviind.servicehub;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/** 갤러리로 칠 앱의 차례(PhotoPickerPlugin.rank) — ./gradlew testDebugUnitTest */
public class PhotoPickerPluginTest {

    @Test
    public void 사용자가_깐_앱과_Google_포토는_갤러리가_아니다() {
        assertEquals(0, PhotoPickerPlugin.rank("org.fossify.gallery", false, true));
        assertEquals(0, PhotoPickerPlugin.rank("com.example.files", false, false));
        assertEquals(0, PhotoPickerPlugin.rank(PhotoPickerPlugin.GOOGLE_PHOTOS, true, true));
    }

    @Test
    public void 미리_깔린_앱은_삼성_갤러리_갤러리_앱_파일_관리자_차례() {
        int samsung = PhotoPickerPlugin.rank(PhotoPickerPlugin.SAMSUNG_GALLERY, true, false);
        int gallery = PhotoPickerPlugin.rank("com.miui.gallery", true, true);
        int files = PhotoPickerPlugin.rank("com.google.android.documentsui", true, false);
        assertTrue(samsung > gallery);
        assertTrue(gallery > files);
        assertTrue(files > 0);
    }
}
