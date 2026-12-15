'use strict'
const stage=['beam-junction','flag-cross','flag-bundle','ledger-pair','beam-return','beam-bay','beam-strip','beam-border','beam-lanes','beam-turn','beam-interior','open-pair','bar-chords','through-row','row-bridge','row-return','pocket','key','accidental','return','fork','ownership','attachment','mass-cut','levels','terminal','span','pair','hook','mass','staff-loop','rejoin','circuit','shaft','branches','chord-path','carrier','partition'].find(s=>process.argv.includes('--'+s))
module.exports={source:'data/int-results/integral-'+(stage||'incidence'),suffix:stage?'-'+stage:''}
