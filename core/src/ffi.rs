use crate::Session;
use serde::Serialize;
use std::ffi::{c_char, CStr, CString};
use std::ptr;

unsafe fn input<'a>(value: *const c_char) -> Option<&'a str> {
    if value.is_null() {
        return None;
    }
    CStr::from_ptr(value).to_str().ok()
}

fn json(value: impl Serialize) -> *mut c_char {
    serde_json::to_vec(&value)
        .ok()
        .and_then(|bytes| CString::new(bytes).ok())
        .map_or(ptr::null_mut(), CString::into_raw)
}

#[no_mangle]
pub unsafe extern "C" fn mon_session_create(
    options: *const c_char,
    saved: *const c_char,
) -> *mut Session {
    let Some(config) = input(options).and_then(|s| serde_json::from_str(s).ok()) else {
        return ptr::null_mut();
    };
    let progress = input(saved).and_then(|s| serde_json::from_str(s).ok());
    Box::into_raw(Box::new(Session::new(config, progress)))
}

#[no_mangle]
pub unsafe extern "C" fn mon_session_free(session: *mut Session) {
    if !session.is_null() {
        drop(Box::from_raw(session));
    }
}

#[no_mangle]
pub unsafe extern "C" fn mon_press(
    session: &mut Session,
    code: *const c_char,
    shifted: bool,
    now: f64,
) -> i32 {
    input(code)
        .and_then(|key| session.press(key, shifted, now))
        .map_or(-1, i32::from)
}

#[no_mangle]
pub extern "C" fn mon_erase(session: &mut Session) {
    session.erase();
}

#[no_mangle]
pub extern "C" fn mon_pause(session: &mut Session, now: f64) {
    session.pause(now);
}

#[no_mangle]
pub extern "C" fn mon_go_to(session: &mut Session, line: usize, now: f64) {
    session.go_to(line, now);
}

#[no_mangle]
pub extern "C" fn mon_restart_line(session: &mut Session, now: f64) {
    session.restart_line(now);
}

#[no_mangle]
pub extern "C" fn mon_elapsed(session: &Session, now: f64) -> f64 {
    session.elapsed(now)
}

#[no_mangle]
pub extern "C" fn mon_state_json(session: &Session) -> *mut c_char {
    json(session.state())
}

#[no_mangle]
pub extern "C" fn mon_snapshot_json(session: &Session) -> *mut c_char {
    json(session.snapshot())
}

#[no_mangle]
pub unsafe extern "C" fn mon_string_free(value: *mut c_char) {
    if !value.is_null() {
        drop(CString::from_raw(value));
    }
}
