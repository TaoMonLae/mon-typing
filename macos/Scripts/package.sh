set -euo pipefail
cd "$(dirname "$0")/.."
identity="${SIGN_IDENTITY:-}"
profile="${NOTARY_PROFILE:-}"

notarize() {
    local report="$stage/notary.plist"
    local outcome=0
    xcrun notarytool submit "$1" --keychain-profile "$profile" --wait --output-format plist >"$report" ||
        outcome=$?
    if [[ "$outcome" -ne 0 || "$(plutil -extract status raw "$report")" != Accepted ]]; then
        cat "$report" >&2
        submission="$(plutil -extract id raw "$report")" &&
            xcrun notarytool log "$submission" --keychain-profile "$profile" >&2
        exit 1
    fi
}

entitlements="MonTyping/MonTyping.entitlements"
xcodebuild -project MonTyping.xcodeproj -scheme MonTyping -configuration Release \
  -destination 'generic/platform=macOS' -derivedDataPath build/Derived \
  'ARCHS=arm64 x86_64' ONLY_ACTIVE_ARCH=NO CODE_SIGN_ENTITLEMENTS= build
app="build/Derived/Build/Products/Release/Mon Typing.app"
binary="$app/Contents/MacOS/Mon Typing"
architectures="$(xcrun lipo -archs "$binary")"
for arch in arm64 x86_64; do
    [[ " $architectures " == *" $arch "* ]] || exit 1
done
stage="$(mktemp -d "$PWD/build/disk.XXXXXX")"
trap 'rm -rf -- "$stage"' EXIT
disk="$stage/disk"
mkdir "$disk"
if [[ -n "$identity" ]]; then
    codesign --force --options runtime --timestamp --entitlements "$entitlements" --sign "$identity" "$app"
fi
codesign --verify --deep --strict "$app"
if [[ -n "$profile" ]]; then
    ditto -c -k --keepParent "$app" "$stage/app.zip"
    notarize "$stage/app.zip"
    xcrun stapler staple "$app"
fi
ditto "$app" "$disk/Mon Typing.app"
ln -s /Applications "$disk/Applications"
target="build/Mon-Typing-Native-Universal.dmg"
hdiutil create -ov -format UDZO -volname "Mon Typing" -srcfolder "$disk" "$target"
hdiutil verify "$target"
if [[ -n "$identity" ]]; then
    codesign --force --timestamp --sign "$identity" "$target"
fi
if [[ -n "$profile" ]]; then
    notarize "$target"
    xcrun stapler staple "$target"
    xcrun stapler validate "$target"
    spctl --assess --type execute --verbose=2 "$app"
    spctl --assess --type open --context context:primary-signature --verbose=2 "$target"
fi
