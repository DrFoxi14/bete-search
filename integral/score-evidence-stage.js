'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {dir,source}=require('./score-source')
const {explain}=require('./score-history')
const hasTurns=['--pen-turn','--pen-span','--pen-crossing','--pen-overhang','--pen-shared-tip','--pen-flag-run','--pen-island','--pen-exterior-cycles','--pen-beam-row-gap','--pen-beam-splice','--pen-group-fill','--pen-beam-witness','--pen-exterior-sign','--pen-rest-junction','--pen-beam-fringe','--pen-bar-row-ends','--pen-bar-ports','--pen-bar-components','--pen-flag-ownership','--pen-flag-open-arm','--pen-head-junction','--pen-flag-crossing','--pen-flag-bundle','--pen-flag-shared-end','--pen-flag-stitch','--pen-flag-return-tip','--pen-flag-joint','--pen-bar-overlap','--pen-flat-neighbor','--pen-flag-return-mass','--pen-paired-leaves','--pen-flag-window','--pen-opposed-tip','--pen-beam-cell','--pen-loose-fork','--pen-row-bend','--pen-fork-turn','--pen-cross-sign','--pen-gap-turn','--pen-bar-chain','--pen-row-bridge-rest','--pen-row-stack','--pen-radial-mark','--pen-interstaff-mark','--pen-row-circuit','--pen-shaft-end','--pen-bar-link','--pen-row-rest-domain','--pen-curl-levels','--pen-row-curl','--pen-row-fork','--pen-row-pair','--pen-row-ownership','--pen-row-hook','--pen-row-span','--pen-rest-fork','--pen-row-turn','--pen-beam-seat','--pen-group-arm','--pen-gap-return','--pen-row-arc','--pen-flag-return-row','--pen-flag-triangle','--pen-quarter-fork','--pen-group-review','--pen-flag-pair','--pen-beam-end','--pen-row-events','--pen-flag-review','--pen-beam-profile','--pen-page-profile','--pen-rest-row','--pen-bar-reach','--pen-flag-row-loop','--pen-flag-shared-row','--pen-flag-cell','--pen-flag-chain','--pen-row-dot','--pen-flag-pocket','--pen-ring-dot','--pen-twin-face','--pen-rim-shaft','--pen-mass-fill','--pen-mass-ring','--pen-ledger-ring','--pen-space-ring','--pen-bar-choice','--pen-flag-incidence','--pen-flag-eye','--pen-flag-tail','--pen-beam-rungs','--pen-inner-arm','--pen-double-track','--pen-shared-voices','--pen-beam-ring','--pen-mass-pivot','--pen-open-cell','--pen-tip-carrier','--pen-flag-fork','--pen-flag-return','--pen-rest-walk','--pen-rest-ports','--pen-prefix-chain','--pen-prefix','--pen-return-cell','--pen-common','--pen-lenses','--pen-fragment','--pen-chord-corner'].some(t=>process.argv.includes(t))
for(const page of pages){
	const read=s=>JSON.parse(fs.readFileSync(dir+page+s+'.json','utf8'))
	const keep=process.argv.includes('--pen-reversal')||process.argv.includes('--pen-chord')||hasTurns
	const r=keep?JSON.parse(fs.readFileSync(source+'/'+page+'.json','utf8')).relations:null
	const history=stage=>JSON.parse(fs.readFileSync('data/int-results/score-'+stage+'/'+page+'.evidence.json','utf8'))
	const {result,retired}=explain(r,read(''),read('.fill'),history,keep,hasTurns)
	if(hasTurns)fs.writeFileSync(dir+page+'.retired.json',JSON.stringify(retired))
	fs.writeFileSync(dir+page+'.evidence.json',JSON.stringify(result))
}
