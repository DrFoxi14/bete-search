'use strict'
const stage=['pen-quarter-fork','pen-group-review','pen-flag-pair','pen-beam-end','pen-row-events','pen-flag-review','pen-beam-profile','pen-page-profile','pen-rest-row','pen-bar-reach','pen-flag-row-loop','pen-flag-shared-row','pen-flag-cell','pen-flag-chain','pen-row-dot','pen-flag-pocket','pen-ring-dot','pen-twin-face','pen-rim-shaft','pen-mass-fill','pen-mass-ring','pen-ledger-ring','pen-space-ring','pen-bar-choice','pen-flag-incidence','pen-flag-eye','pen-flag-tail','pen-beam-rungs','pen-inner-arm','pen-double-track','pen-shared-voices','pen-beam-ring','pen-mass-pivot','pen-open-cell','pen-tip-carrier','pen-flag-fork','pen-flag-return','pen-rest-walk','pen-rest-ports','pen-prefix-chain','pen-prefix','pen-return-cell','pen-common','pen-lenses','pen-fragment','pen-chord-corner','pen-island','pen-flag-run','pen-shared-tip','pen-overhang','pen-crossing','pen-span','pen-turn','pen-chord','pen-reversal','pen-anchor','pen-open','pen-bridge','pen-incidence'].find(t=>process.argv.includes('--'+t))
const root='data/int-results/'
const source=root+'integral-'+(stage||'ledger-fragments')
const dir=root+'score-'+(stage||'system')+'/'
module.exports={source,dir}
