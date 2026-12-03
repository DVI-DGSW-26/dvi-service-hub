// 배포된 허브를 띄우는 Windows 껍데기 — 웹 빌드를 넣지 않아 로그인 쿠키 · /api/auth 가 그대로 돌고, 웹 배포만으로 바뀐다(ADR 0007 과 같은 모양)
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::webview::NewWindowResponse;
use tauri::window::Color;
use tauri::{Manager, Theme, Url, WebviewWindowBuilder};

/// 앱 안에서 여는 곳: 허브, 통합 로그인(Keycloak), Keycloak 이 넘기는 Google 로그인. 로그인 · 로그아웃 · 계정 콘솔이 같은 쿠키 저장소에서 끝난다.
/// Google 은 Android WebView 와 달리 WebView2(UA 가 Edge 와 같다)는 막지 않았다(2026-12-03 확인, README)
const IN_APP: &[&str] = &["service-hub.dvi-ind.com", "api.dvi-ind.com", "accounts.google.com"];

fn in_app(url: &Url) -> bool {
    url.scheme() == "https" && url.host_str().is_some_and(|h| IN_APP.contains(&h))
}

/// 허브 밖 주소는 시스템 브라우저로. 허브에 XSS 가 생겨도 file: 같은 주소로 프로그램을 열지 못하게 웹 주소 · 메일만 넘긴다
fn open_outside(url: &Url) {
    if matches!(url.scheme(), "https" | "http" | "mailto") {
        let _ = tauri_plugin_opener::open_url(url.as_str(), None::<&str>);
    }
}

fn main() {
    tauri::Builder::default()
        // 두 번째로 실행하면 새 창 대신 떠 있는 창을 앞으로
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
        }))
        .setup(|app| {
            // 창은 tauri.conf.json 의 설정(create: false)으로 여기서 만든다 — 이동 · 새 창 처리를 붙이려고
            let config = app.config().app.windows[0].clone();
            let window = WebviewWindowBuilder::from_config(app.handle(), &config)?
                // 바탕을 칠한 뒤에 보인다 — 허브가 오기 전 흰 창이 번쩍이지 않게
                .visible(false)
                .on_navigation(|url| {
                    let ok = in_app(url);
                    if !ok {
                        open_outside(url);
                    }
                    ok
                })
                // target=_blank · window.open: 허브 · 통합 로그인이면 같은 세션의 앱 창, 밖이면 시스템 브라우저
                .on_new_window(|url, _| {
                    if in_app(&url) {
                        NewWindowResponse::Allow
                    } else {
                        open_outside(&url);
                        NewWindowResponse::Deny
                    }
                })
                .build()?;
            // 허브의 로고 화면(apps/web/index.html 의 #boot)과 같은 바탕 — 허브가 뜨면 그 로고가 같은 바탕 위에 이어진다
            let dark = window.theme()? == Theme::Dark;
            window.set_background_color(Some(if dark { Color(0x0d, 0x0e, 0x12, 255) } else { Color(0xf3, 0xf4, 0xf7, 255) }))?;
            window.show()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("허브 창을 열지 못했어요");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_hub_and_login_stay_in_app() {
        let u = |s: &str| Url::parse(s).unwrap();
        assert!(in_app(&u("https://service-hub.dvi-ind.com/schedule")));
        assert!(in_app(&u("https://api.dvi-ind.com/realms/x/protocol/openid-connect/auth")));
        assert!(in_app(&u("https://accounts.google.com/v3/signin/identifier")));
        assert!(!in_app(&u("http://service-hub.dvi-ind.com/")));
        assert!(!in_app(&u("https://service-hub.dvi-ind.com.evil.com/")));
        assert!(!in_app(&u("https://flow.team/")));
    }
}
