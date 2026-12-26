#!/bin/bash
# desktop/release-check.sh [IDSR.app]: pachetul e curat de release — nimic de depanare, niciun simbol propriu, nicio cale de pe
# calculatorul pe care s-a construit
set -euo pipefail
A="${1:-$(dirname "$0")/build/IDSR.app}"; bad=0
no() { echo "  ✗ $1"; bad=1; }
X="$(find "$A" \( -name '*.dSYM' -o -name '*.o' -o -name '*.map' -o -name '*.swiftmodule' -o -name '.DS_Store' -o -name '*.log' \) -print)"
[ -z "$X" ] || no "fișiere de depanare în pachet: $X"
for f in "$A/Contents/MacOS/IDSR" "$A/Contents/Helpers/engine2" "$A/Contents/Helpers/idsr-app"; do
	n="$(basename "$f")"
	for a in $(lipo -archs "$f"); do
		[ "$(nm -arch "$a" -a "$f" 2>/dev/null | grep -cE ' (OSO|SO|FUN|STSYM|GSYM) ' || true)" = 0 ] || no "$n ($a): are date de depanare"
		# (fără simboluri proprii definite, în afară de antetul programului)
		d="$(nm -arch "$a" -U "$f" 2>/dev/null | grep -vcE '__mh_execute_header|_main$|^$|:$' || true)"
		[ "$d" = 0 ] || no "$n ($a): $d simboluri proprii rămase"
		otool -arch "$a" -l "$f" | grep -q '__DWARF' && no "$n ($a): are secțiuni DWARF" || true
	done
	strings - "$f" | grep -q "/Users/" && no "$n: conține o cale de pe acest calculator" || true
done
codesign --verify --deep --strict "$A" || no "semnătura nu e întreagă"
[ $bad = 0 ] && echo "release: curat ($(lipo -archs "$A/Contents/Helpers/engine2"), strip verificat, fără .dSYM)" || exit 1
