#!/bin/sh
# Builds the downloads. Needs Go, on a Mac also the Xcode command line tools for the Mac version.
#   ./build.sh          both, as far as this machine can
#   ./build.sh win      only Windows
set -e
cd "$(dirname "$0")"; NAME=$(sed -n 's/^const title = "\(.*\)"/\1/p' name.go); OUT=${OUT:-dist}; WHAT=${1:-all}
V=$(echo "$VERSION" | sed -n 's/^v\([0-9]*\.[0-9]*\)$/\1/p'); V=${V:-1.0}      # GitHub sets VERSION to the tag, for example v1.2
rm -rf web; mkdir -p web "$OUT"; for f in index.html style.css icon.svg icon.png app.webmanifest js sounds.pack $(cat extra.txt 2>/dev/null); do [ ! -e "../$f" ] || cp -R "../$f" web/; done; find web -name .DS_Store -delete
if [ "$WHAT" != mac ]; then
  go run github.com/tc-hib/go-winres@v0.3.3 simply --arch amd64 --manifest gui --icon ../icon.png --product-name "$NAME" --file-description "$NAME" --product-version $V.0.0 --file-version $V.0.0
  GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w -H windowsgui" -o "$OUT/$NAME.exe" .; rm -f rsrc_windows_*.syso
  (cd "$OUT" && rm -f "$NAME-Windows.zip" && python3 -c "import sys,zipfile; z=zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_DEFLATED,compresslevel=9); z.write(sys.argv[2])" "$NAME-Windows.zip" "$NAME.exe")
fi
if [ "$WHAT" != win ] && [ "$(uname)" = Darwin ]; then
  export MACOSX_DEPLOYMENT_TARGET=12.0 CGO_ENABLED=1; T=$(mktemp -d); for a in arm64 amd64; do c=$a; [ $a = amd64 ] && c=x86_64; GOOS=darwin GOARCH=$a CC="clang -arch $c" go build -trimpath -ldflags "-s -w" -o "$T/$a" .; done
  A="$OUT/$NAME.app/Contents"; rm -rf "$OUT/$NAME.app"; mkdir -p "$A/MacOS" "$A/Resources" "$T/icon.iconset"; lipo -create "$T/arm64" "$T/amd64" -output "$A/MacOS/$NAME"
  for s in 16 32 128 256; do sips -z $s $s ../icon-mac.png --out "$T/icon.iconset/icon_${s}x$s.png" >/dev/null; sips -z $((s*2)) $((s*2)) ../icon-mac.png --out "$T/icon.iconset/icon_${s}x$s@2x.png" >/dev/null; done; iconutil -c icns "$T/icon.iconset" -o "$A/Resources/icon.icns"
  cat > "$A/Info.plist" <<P
<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict><key>CFBundleName</key><string>$NAME</string><key>CFBundleExecutable</key><string>$NAME</string><key>CFBundleIdentifier</key><string>io.github.rquw.$(echo $NAME | tr A-Z a-z)</string><key>CFBundleIconFile</key><string>icon</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleShortVersionString</key><string>$V</string><key>CFBundleVersion</key><string>$V</string><key>LSMinimumSystemVersion</key><string>12.0</string><key>NSHighResolutionCapable</key><true/><key>LSApplicationCategoryType</key><string>public.app-category.games</string><key>NSLocalNetworkUsageDescription</key><string>So phones in the same wifi can join.</string><key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict></dict></plist>
P
  codesign --force -s - "$OUT/$NAME.app" 2>/dev/null; (cd "$OUT" && rm -f "$NAME-Mac.zip" && ditto -c -k --norsrc --keepParent "$NAME.app" "$NAME-Mac.zip"); rm -rf "$T"
fi
ls -la "$OUT" | awk 'NR>3 {print $5, $9}'
