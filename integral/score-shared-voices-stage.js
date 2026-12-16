'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {solve}=require('./score-shared-voices')
const stage=['pen-axis-hook','pen-shared-axis','pen-ledger-pivot','pen-row-pivot','pen-beam-return','pen-beam-interior','pen-chord-arms','pen-chord-loops','pen-dot-exterior','pen-row-incidence','pen-rest-split-tip','pen-flat-ports','pen-rest-twins','pen-row-loop','pen-row-echo','pen-row-voices','pen-flag-row-return','pen-flag-polarity','pen-exterior-cycles','pen-beam-row-gap','pen-beam-splice','pen-group-fill','pen-beam-witness','pen-exterior-sign','pen-rest-junction','pen-beam-fringe','pen-bar-row-ends','pen-bar-ports','pen-bar-components','pen-flag-ownership','pen-flag-open-arm','pen-head-junction','pen-flag-crossing','pen-flag-bundle','pen-flag-shared-end','pen-flag-stitch','pen-flag-return-tip','pen-flag-joint','pen-bar-overlap','pen-flat-neighbor','pen-flag-return-mass','pen-paired-leaves','pen-flag-window','pen-opposed-tip','pen-beam-cell','pen-loose-fork','pen-row-bend','pen-fork-turn','pen-cross-sign','pen-gap-turn','pen-bar-chain','pen-row-bridge-rest','pen-row-stack','pen-radial-mark','pen-interstaff-mark','pen-row-circuit','pen-shaft-end','pen-bar-link','pen-row-rest-domain','pen-curl-levels','pen-row-curl','pen-row-fork','pen-row-pair','pen-row-ownership','pen-row-hook','pen-row-span','pen-rest-fork','pen-row-turn','pen-beam-seat','pen-group-arm','pen-gap-return','pen-row-arc','pen-flag-return-row','pen-flag-triangle','pen-quarter-fork','pen-group-review','pen-flag-pair','pen-beam-end','pen-row-events','pen-flag-review','pen-beam-profile','pen-page-profile','pen-rest-row','pen-bar-reach','pen-flag-row-loop','pen-flag-shared-row','pen-flag-cell','pen-flag-chain','pen-row-dot','pen-flag-pocket','pen-ring-dot','pen-twin-face','pen-rim-shaft','pen-mass-fill','pen-mass-ring','pen-ledger-ring','pen-space-ring','pen-bar-choice','pen-flag-incidence','pen-flag-eye','pen-flag-tail','pen-beam-rungs','pen-inner-arm','pen-double-track'].find(t=>process.argv.includes('--'+t))||'pen-shared-voices'
const root='data/int-results/',dir=root+'score-'+stage+'/'
for(const page of pages){
	const input=JSON.parse(fs.readFileSync(root+'integral-'+stage+'/'+page+'.json'))
	const m=JSON.parse(fs.readFileSync(dir+page+'.fill.json'))
	const results=input.relations.signals.filter(t=>t.source==='pen-shared-voices').map(t=>solve(m,t.proof))
	fs.writeFileSync(dir+page+'.shared.json',JSON.stringify(results))
	if(results.length)console.log(page,results.map(r=>r.solutions.map(t=>t.events.map(e=>e.ticks.join('/')).join())))
}
