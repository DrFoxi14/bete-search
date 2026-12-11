// IDSR · port C++17 · STRATUL 4 — L4-4: tupletul ca operator exact p/q pe un interval.
//
// §5 · invariantul: tupletul nu se citește din nicio mărime desenată; e un operator rațional exact (factor q/p) aplicat
// duratelor nominale ale unui interval. EXPLICIT: când faptul (cifră, paranteză) intră în nucleu (cheia opțională
// G.tuplets; Stratul 3 nu o dă încă) — atunci face parte din ecuația obișnuită. IMPLICIT: doar pe o grupă ÎNTREAGĂ de
// grinzi (conectivitate: grinzile comune îi leagă tijele; D-L3 a) și doar când ecuația obișnuită a măsurii are 0 soluții.
// D-L3 a REVIZUITĂ (2026-12-11, etapa L4-HONESTY): tupletul implicit nu mai e o afirmație — fără cifră / paranteză în
// nucleu, același exces îl dă o citire greșită a grinzilor (corpus F1: grinda secundară absorbită de un rând). Regula
// binară de mai jos servește doar ca să NUMEASCĂ grupele care l-ar fi dat (semnalul tuplet-implicit-interzis,
// motivul fără-dovadă-vizuală); măsura rămâne contradicție.
// Pen Test: o grupă trasă strâmb sau înghesuită are aceleași tije și aceleași grinzi; nimic nu depinde de spațiere.
// Strat: 4.
//
// Regula binară (D-L3 a, v1): grupa cu suma nominală REDUSĂ p/q (q = 2^j, pentru că duratele nominale sunt diadice) se
// citește „p în timpul lui 2^⌊log₂p⌋”: durata ei reală e 2^⌊log₂p⌋/q (factorul 2^⌊log₂p⌋/p pe fiecare eveniment al ei).
// Ex.: trei optimi (3/2) → 1 pătrime (3:2); cinci șaisprezecimi (5/4) → 1 pătrime (5:4). Dacă p e o putere a lui 2, grupa e
// deja binară: niciun tuplet (factorul ar fi 1).
//
// NEACOPERIT, explicit: tupletele implicite față de un timp COMPUS 3·2^k — ex. 5:6 în 6/8 (cinci optimi în timpul a șase,
// adică 5/2 → 3 pătrimi), duoletul 2:3, cvartoletul 4:6 — nu ies din regula binară (ea dă 5/2 → 2, nu 3; iar 2 și 4 sunt
// deja binare). Asemenea măsuri rămân „contradicție” (lipsa / excesul exact) până intră tupletele EXPLICITE în nucleu; nu
// se inventează un al doilea set de rapoarte ca să le „explice”.
#include "brain.hpp"

namespace brain {

namespace detail {

bool implicitTuplet(const Rat& sum, Rat& actual, int64_t& p, int64_t& inTimeOf) {
	if (sum.sign() <= 0) return false;
	const int64_t n = sum.num(), d = sum.den();
	if (d & (d - 1)) return false;        // (numitorul nu e o putere a lui 2: suma nu e diadică — nu e grupă nominală)
	if ((n & (n - 1)) == 0) return false; // p putere a lui 2: grupa e deja binară
	int64_t k = 1;
	while (k <= n / 2) k <<= 1;           // 2^⌊log₂p⌋ < p (p nu e o putere a lui 2)
	actual = Rat::of(k, d);
	int64_t a = n, b = k;                 // raportul afișat, redus: 6:4 → 3:2
	while (b) { const int64_t t = a % b; a = b; b = t; }
	p = n / a; inTimeOf = k / a;
	return true;
}

} // namespace detail

} // namespace brain
