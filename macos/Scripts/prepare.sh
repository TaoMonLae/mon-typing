set -eu
export PATH="$HOME/.cargo/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
cd "$SRCROOT"
node Scripts/course.mjs
export CARGO_TARGET_DIR="$PROJECT_TEMP_DIR/rust"
archives=()
for arch in $ARCHS; do
    case "$arch" in
        arm64) target=aarch64-apple-darwin ;;
        x86_64) target=x86_64-apple-darwin ;;
        *) echo "Unsupported architecture $arch" >&2; exit 1 ;;
    esac
    cargo build --manifest-path ../core/Cargo.toml --locked --target "$target" --release
    archives+=("$CARGO_TARGET_DIR/$target/release/libmon_core.a")
done
mkdir -p "$BUILT_PRODUCTS_DIR"
xcrun lipo -create "${archives[@]}" -output "$BUILT_PRODUCTS_DIR/libmon_core.a"
