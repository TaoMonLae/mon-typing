set -euo pipefail
cd "$(dirname "$0")/.."
export NOTARY_PROFILE="${NOTARY_PROFILE:-mon-typing}"
if [[ -z "${SIGN_IDENTITY:-}" ]]; then
    SIGN_IDENTITY="$(security find-identity -v -p codesigning |
        awk '/Developer ID Application:/ && !found { print $2; found = 1 }')"
fi
if [[ -z "$SIGN_IDENTITY" ]]; then
    echo "No Developer ID Application certificate was found in your keychain." >&2
    echo "Add one in Xcode: Settings, Accounts, Manage Certificates." >&2
    exit 1
fi
export SIGN_IDENTITY
if ! xcrun notarytool history --keychain-profile "$NOTARY_PROFILE" >/dev/null; then
    echo "Apple did not accept the saved login \"$NOTARY_PROFILE\". Save it with:" >&2
    echo "xcrun notarytool store-credentials $NOTARY_PROFILE" >&2
    exit 1
fi
exec /bin/bash Scripts/package.sh
