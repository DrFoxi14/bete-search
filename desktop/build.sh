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

# 1. binarele motorului (aceleași surse ca engine2/build.sh și port/cpp17/build.sh). Release: optimizat, fără simboluri vizibile, fără
# date de depanare, fără căile acestui calculator în binare. Fiecare fișier, pe fiecare procesor, se compilează separat
REL="-O3 -DNDEBUG -g0 -fvisibility=hidden -fvisibility-inlines-hidden -mmacosx-version-min=$MIN -std=c++17 -ffile-prefix-map=$ROOT=."
OBJ="$(mktemp -d)"; trap 'rm -rf "$OBJ"' EXIT
units() { # units <nume> <director> <opțiuni> <surse…>
	local n="$1" dir="$2" opt="$3"; shift 3
	for a in $ARCHS; do for f in "$@"; do echo "clang++ -arch $a $REL $opt -c '$dir/$f' -o '$OBJ/$n-$a-${f//\//_}.o'"; done; done
}
{ (cd "$ROOT/engine2" && units engine2 "$ROOT/engine2" "" src/*.cpp)
  (cd "$ROOT/port/cpp17" && units idsr-app "$ROOT/port/cpp17" "-ffp-contract=off -fno-fast-math -DIDSR_NO_INSPECT -DIDSR_SRC_FP='\"desktop\"'" src/main.cpp src/lines/*.cpp src/relations/*.cpp src/brain/*.cpp src/format/*.cpp); } > "$OBJ/list"
tr '\n' '\0' < "$OBJ/list" | xargs -0 -P "$(( $(sysctl -n hw.ncpu) * 2 / 3 ))" -n 1 bash -c
for n in engine2 idsr-app; do
	for a in $ARCHS; do clang++ -arch $a -mmacosx-version-min=$MIN -Wl,-dead_strip -Wl,-no_exported_symbols "$OBJ/$n-$a-"*.o -o "$OBJ/$n.$a"; done
	lipo -create $(for a in $ARCHS; do echo "$OBJ/$n.$a"; done) -output "$B/bin/$n"
done
# 2. fereastra
P=(); for a in $ARCHS; do swiftc -O -gnone -Xlinker -no_exported_symbols -swift-version 5 -target $a-apple-macos$MIN src/main.swift src/Engines.swift src/Render.swift -o "$B/bin/IDSR-$a" & P+=($!); done
swiftc -O -swift-version 5 -parse-as-library src/render-cli.swift src/Render.swift -o "$B/bin/render-cli" & P+=($!)
for p in "${P[@]}"; do wait "$p"; done
lipo -create $(for a in $ARCHS; do echo "$B/bin/IDSR-$a"; done) -output "$B/bin/IDSR"
# 3. pachetul
A="$B/IDSR.app"; rm -rf "$A"; mkdir -p "$A/Contents/MacOS" "$A/Contents/Helpers" "$A/Contents/Resources/web"
cp Info.plist "$A/Contents/Info.plist"; cp "$B/bin/IDSR" "$A/Contents/MacOS/IDSR"; cp "$B/bin/engine2" "$B/bin/idsr-app" "$A/Contents/Helpers/"
for f in v2.html $(sed -n 's/.*<script src="\([^"]*\)".*/\1/p' "$ROOT/app/web/v2.html"); do cp "$ROOT/app/web/$f" "$A/Contents/Resources/web/"; done
if [ ! -f "$B/IDSR.icns" ] || [ src/icon.swift -nt "$B/IDSR.icns" ]; then rm -rf "$B/IDSR.iconset"; mkdir "$B/IDSR.iconset"; swiftc src/icon.swift -o "$B/bin/icon"; "$B/bin/icon" "$B/IDSR.iconset"; iconutil -c icns "$B/IDSR.iconset" -o "$B/IDSR.icns"; fi
cp "$B/IDSR.icns" "$A/Contents/Resources/IDSR.icns"; printf 'APPL????' > "$A/Contents/PkgInfo"
strip "$A/Contents/Helpers/"* "$A/Contents/MacOS/IDSR" 2>&1 | grep -v "invalidate the code signature" || true
OPT=(--force --sign "$SIGN"); [ "$SIGN" = "-" ] || OPT+=(--options runtime --timestamp)
for f in "$A/Contents/Helpers/engine2" "$A/Contents/Helpers/idsr-app" "$A"; do codesign "${OPT[@]}" "$f" 2>&1 | grep -v 'replacing existing signature' || true; done
codesign --verify --deep --strict "$A"
"$PWD/release-check.sh" "$A"
# 4. discul de instalare: aplicația și scurtătura spre Applications
D="$B/dmg"; rm -rf "$D" "$B/IDSR.dmg"; mkdir "$D"; cp -R "$A" "$D/"; ln -s /Applications "$D/Applications"
hdiutil create -quiet -volname IDSR -srcfolder "$D" -format UDZO -fs HFS+ "$B/IDSR.dmg"
rm -rf "$D"
du -sh "$A" "$B/IDSR.dmg"
