#!/bin/bash
# IDSR.app + IDSR.dmg (macOS ≥ 13.3, Apple Silicon și Intel), numai cu Command Line Tools: Swift (AppKit + WebKit), clang++.
#   desktop/build.sh        → desktop/build/IDSR.app și desktop/build/IDSR.dmg
#   ARCHS=arm64 desktop/build.sh → doar pentru procesorul acesta
#   IDSR_SIGN="Developer ID Application: …" → semnat pentru distribuție (altfel semnătură ad-hoc: pe alt Mac, Gatekeeper cere
#     o confirmare în System Settings → Privacy & Security)
set -euo pipefail
cd "$(dirname "$0")"
B="$PWD/build"; ROOT="$(cd .. && pwd)"; ARCHS="${ARCHS:-arm64 x86_64}"; MIN=13.3; SIGN="${IDSR_SIGN:--}"
mkdir -p "$B/bin"
CXXA=""; for a in $ARCHS; do CXXA="$CXXA -arch $a"; done

# 1. binarele motorului (aceleași surse ca engine2/build.sh și port/cpp17/build.sh)
(cd "$ROOT/engine2" && clang++ $CXXA -mmacosx-version-min=$MIN -std=c++17 -O2 -o "$B/bin/engine2" src/*.cpp) &
E1=$!
(cd "$ROOT/port/cpp17" && clang++ $CXXA -mmacosx-version-min=$MIN -std=c++17 -O3 -ffp-contract=off -fno-fast-math -DIDSR_NO_INSPECT -DIDSR_SRC_FP='"desktop"' src/main.cpp src/lines/*.cpp src/relations/*.cpp src/brain/*.cpp src/format/*.cpp -o "$B/bin/idsr-app") &
E2=$!
# 2. fereastra
P=(); for a in $ARCHS; do swiftc -O -swift-version 5 -target $a-apple-macos$MIN src/main.swift src/Engines.swift src/Render.swift -o "$B/bin/IDSR-$a" & P+=($!); done
swiftc -O -swift-version 5 -parse-as-library src/render-cli.swift src/Render.swift -o "$B/bin/render-cli" & P+=($!)
for p in $E1 $E2 "${P[@]}"; do wait "$p"; done
lipo -create $(for a in $ARCHS; do echo "$B/bin/IDSR-$a"; done) -output "$B/bin/IDSR"
# 3. pachetul
A="$B/IDSR.app"; rm -rf "$A"; mkdir -p "$A/Contents/MacOS" "$A/Contents/Helpers" "$A/Contents/Resources/web"
cp Info.plist "$A/Contents/Info.plist"; cp "$B/bin/IDSR" "$A/Contents/MacOS/IDSR"; cp "$B/bin/engine2" "$B/bin/idsr-app" "$A/Contents/Helpers/"
for f in v2.html $(sed -n 's/.*<script src="\([^"]*\)".*/\1/p' "$ROOT/app/web/v2.html"); do cp "$ROOT/app/web/$f" "$A/Contents/Resources/web/"; done
if [ ! -f "$B/IDSR.icns" ] || [ src/icon.swift -nt "$B/IDSR.icns" ]; then rm -rf "$B/IDSR.iconset"; mkdir "$B/IDSR.iconset"; swiftc src/icon.swift -o "$B/bin/icon"; "$B/bin/icon" "$B/IDSR.iconset"; iconutil -c icns "$B/IDSR.iconset" -o "$B/IDSR.icns"; fi
cp "$B/IDSR.icns" "$A/Contents/Resources/IDSR.icns"; printf 'APPL????' > "$A/Contents/PkgInfo"
strip -x "$A/Contents/Helpers/"* "$A/Contents/MacOS/IDSR" 2>/dev/null || true
OPT=(--force --sign "$SIGN"); [ "$SIGN" = "-" ] || OPT+=(--options runtime --timestamp)
for f in "$A/Contents/Helpers/engine2" "$A/Contents/Helpers/idsr-app" "$A"; do codesign "${OPT[@]}" "$f"; done
codesign --verify --deep --strict "$A"
# 4. discul de instalare: aplicația și scurtătura spre Applications
D="$B/dmg"; rm -rf "$D" "$B/IDSR.dmg"; mkdir "$D"; cp -R "$A" "$D/"; ln -s /Applications "$D/Applications"
hdiutil create -quiet -volname IDSR -srcfolder "$D" -format UDZO -fs HFS+ "$B/IDSR.dmg"
rm -rf "$D"
du -sh "$A" "$B/IDSR.dmg"
