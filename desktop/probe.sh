#!/bin/bash
# proba cap-coadă a pachetului IDSR.app, cu aplicația adevărată: PDF → .idsr → o corectură → salvare → validare (C++ și JS) →
# închidere → redeschidere prin asocierea .idsr → identitate. desktop/probe.sh <partitura.pdf> [aplicația]
set -euo pipefail
cd "$(dirname "$0")"
PDF="$1"; APP="${2:-$PWD/build/IDSR.app}"; T="$(mktemp -d "${TMPDIR:-/tmp}/idsr-proba.XXXXXX")"; T="$(cd "$T" && pwd -P)"
APP="$(cd "$APP" && pwd -P)"; H="$APP/Contents/Helpers"
up() { pgrep -f "$APP/Contents/" || true; }
[ -z "$(up)" ] || { echo "IDSR.app e deja deschis: închide-l întâi"; exit 1; }
run() { # numele probei, apoi argumentele lui open
	cat probe/comun.js "probe/$1.js" > "$T/$1.js"; rm -f "$T/rezultat.json"; local n="$1"; shift
	open -W --env IDSR_PROBE="$T/$n.js" --env IDSR_PROBE_DIR="$T" "$@"
	sleep 0.5; [ -z "$(up)" ] || { echo "PICĂ $n: au rămas procese: $(up)"; exit 1; }
	mv "$T/rezultat.json" "$T/$n.json"; mv "$T/ecran.png" "$T/$n.png" 2>/dev/null || true
	echo "$n: $(cut -c1-420 "$T/$n.json")"; ! grep -q '"eroare"' "$T/$n.json" || exit 1
}
run 1-citeste -a "$APP" "$PDF"
F="$(ls "$T"/*.idsr)"; cp "$F" "$T/salvat.bin"
"$H/idsr-app" --recode-idsr < "$F" | cmp - "$F" && echo "C++: valid, rescris identic"
node -e '
const fs=require("fs"),R=process.argv[1]+"/../app/web/",I=require(R+"idsr-decoder.js"),D=require(R+"document.js"),X=require(R+"export.js"),S=require(R+"score.js"),b=new Uint8Array(fs.readFileSync(process.argv[2]));
I.decode(b);const o=D.read(b),t={title:o.doc.title,proposals:false,triple:S.threeOrSix(o.doc,o.score)},d=require("path").dirname(process.argv[2]),n=process.argv[2].replace(/\.idsr$/,"");
if(o.changed)throw new Error(o.changed+" măsuri ies altfel");
if(fs.readFileSync(n+".musicxml","utf8")!==X.musicxml(o.score,t))throw new Error("MusicXML diferă");if(Buffer.compare(fs.readFileSync(n+".mid"),Buffer.from(X.midi(o.score,t))))throw new Error("MIDI diferă");
console.log("JS: valid ("+b.length+" octeți), 0 măsuri schimbate, MusicXML și MIDI identice cu cele scrise din fișier")' "$PWD" "$F"
if [ -z "${2:-}" ]; then run 2-redeschide "$F"; else run 2-redeschide -a "$APP" "$F"; fi
cmp "$F" "$T/salvat.bin"
node -e 'const fs=require("fs"),[a,b]=[1,2].map(i=>JSON.parse(fs.readFileSync(process.argv[i])));const sha=require("crypto").createHash("sha256").update(fs.readFileSync(process.argv[3])).digest("hex");if(a.hash!==b.hash||b.sha!==sha||b.dirty)throw new Error("redeschis altfel");console.log("redeschis: identic (starea și fiecare octet)")' "$T/1-citeste.json" "$T/2-redeschide.json" "$F"
run 3-inchide -a "$APP" "$PDF"
echo "TOATE TREC · $T"
