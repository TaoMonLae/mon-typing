set -euo pipefail
cd "$(dirname "$0")/.."
team="${TEAM_ID:-2F489WKWXC}"
case "${1:-package}" in
    package) destination=export ;;
    upload) destination=upload ;;
    *) echo "Usage: Scripts/appstore.sh [package|upload]" >&2; exit 1 ;;
esac

archive="build/Mon-Typing-App-Store.xcarchive"
output="build/app-store"
rm -rf "$archive" "$output"
mkdir -p "$output"

xcodebuild -project MonTyping.xcodeproj -scheme MonTyping -configuration Release \
  -destination 'generic/platform=macOS' -derivedDataPath build/Derived -archivePath "$archive" \
  -allowProvisioningUpdates 'ARCHS=arm64 x86_64' ONLY_ACTIVE_ARCH=NO \
  CODE_SIGN_STYLE=Automatic 'CODE_SIGN_IDENTITY=Apple Development' "DEVELOPMENT_TEAM=$team" archive

app="$archive/Products/Applications/Mon Typing.app"
entitlements="$output/entitlements.plist"
codesign --display --entitlements - --xml "$app" >"$entitlements"
if [[ "$(plutil -extract com\\.apple\\.security\\.app-sandbox raw "$entitlements")" != true ]]; then
    echo "The App Store only takes sandboxed apps, and this build is not sandboxed." >&2
    exit 1
fi
architectures="$(xcrun lipo -archs "$app/Contents/MacOS/Mon Typing")"
for arch in arm64 x86_64; do
    [[ " $architectures " == *" $arch "* ]] || { echo "The build has no $arch part." >&2; exit 1; }
done

options="$output/ExportOptions.plist"
plutil -create xml1 "$options"
plutil -insert method -string app-store-connect "$options"
plutil -insert destination -string "$destination" "$options"
plutil -insert signingStyle -string automatic "$options"
plutil -insert teamID -string "$team" "$options"
plutil -insert manageAppVersionAndBuildNumber -bool NO "$options"
xcodebuild -exportArchive -archivePath "$archive" -exportPath "$output" \
  -exportOptionsPlist "$options" -allowProvisioningUpdates

if [[ "$destination" == upload ]]; then
    echo "Uploaded. The build appears in App Store Connect after Apple has processed it."
else
    echo "The package is in macos/$output. Nothing was uploaded."
fi
