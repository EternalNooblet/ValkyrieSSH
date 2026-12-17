fn main() {
    // `generate_context!` embeds `ui/build` only in production mode. Without Tauri's
    // `custom-protocol` feature the binary loads `build.devUrl` (http://localhost:5173)
    // instead, so a release binary dies with "Connection refused" unless the Vite dev
    // server is running. `tauri build` enables the feature; direct cargo builds pass
    // `--features custom-protocol`. Never compile a release binary that is silently
    // in dev mode.
    if std::env::var("PROFILE").as_deref() == Ok("release") && tauri_build::is_dev() {
        panic!(
            "release build without the custom-protocol feature would load the dev server \
             (http://localhost:5173) instead of the embedded frontend. Build with \
             `--features custom-protocol` (or `cargo tauri build`)."
        );
    }

    // Cargo does not otherwise notice a rebuilt frontend, so a stale `ui/build`
    // would keep being embedded into the binary.
    println!("cargo:rerun-if-changed=ui/build");

    tauri_build::build();
}
