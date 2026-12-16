'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {index}=require('./cross-index')
const {decodeGray}=require('../tools/muscima/png')
const {projection}=require('./rhythm-graph')
const {source,suffix,closure}=require('./rhythm-input')
const dir='data/int-results/integral-rhythm'+suffix
fs.mkdirSync(dir,{recursive:true})
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
for(const page of pages){
	const base=read('data/muscima-pp/out/D5/'+page+'.json')
	const current=read(source+'/'+page+'.json')
	const ctx=index(current),closures=new Map()
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const signal of current.relations.signals){
		const proof=closure(ctx,im,signal)
		if(proof)closures.set(signal,proof)
	}
	const result=projection(base.relations,current.relations,closures)
	const output=['-exterior-beams','-exterior-arms','-row-beam-hooks','-gap-fork','-gap-mass','-gap-row','-gap-interval','-gap-chord','-flag-row-cycle','-flag-conflicts','-paired-chord-arms','-outer-chord-dots','-peer-dots','-ledger-cross','-span-dots','-row-tip','-flank-dots','-port-hooks','-port-ownership','-circuit-hooks','-return-hooks','-paired-cycle-hooks','-rim-hooks','-shaft-end-hooks','-row-fork-hooks','-split-tip-hooks','-open-fork-hooks','-terminal-arm-hooks','-row-loop-hooks','-loop-chord-arm','-flag-loop-pair','-flag-open-pair','-beam-end-conflict','-beam-end-chords','-bridge-head-cycle','-row-spur-hooks','-mass-shaft-path','-system-boundaries','-row-boundaries','-inner-boundaries','-shaft-chord-branches','-shaft-fork-return','-shaft-cycle-chords','-clef-spines','-shaft-continuation','-detached-ledger','-boundary-loops','-shaft-boundaries','-fork-boundaries','-beam-window','-beam-corner','-row-chord-leaves','-beam-head-forks','-flag-shaft-gap','-flag-shaft-circuit','-beam-union','-beam-endpoints','-beam-open-cell','-row-sprout','-row-lobe','-beam-mass-span','-beam-through-tip','-beam-chord-ports','-beam-face-owner','-beam-chord-axis','-bridge-path','-beam-tip-links','-beam-row-trace','-ledger-flag-boundary','-row-crossing-bars','-opposed-rows','-ledger-obligation','-ledger-fragments','-pen-transfer','-pen-ledgers','-pen-staff'].includes(suffix)?require('./exterior-readings').exteriorReadings(ctx,im,result):result
	if(suffix==='-flag-conflicts'||suffix==='-paired-chord-arms'||suffix==='-outer-chord-dots'||suffix==='-peer-dots'||suffix==='-ledger-cross'||suffix==='-span-dots'||suffix==='-row-tip'||suffix==='-flank-dots'||suffix==='-port-hooks'||suffix==='-port-ownership'||suffix==='-circuit-hooks'||suffix==='-return-hooks'||suffix==='-paired-cycle-hooks'||suffix==='-rim-hooks'||suffix==='-shaft-end-hooks'||suffix==='-row-fork-hooks'||suffix==='-split-tip-hooks'||suffix==='-open-fork-hooks'||suffix==='-terminal-arm-hooks'||suffix==='-row-loop-hooks'||suffix==='-loop-chord-arm'||suffix==='-flag-loop-pair'||suffix==='-flag-open-pair'||suffix==='-beam-end-conflict'||suffix==='-beam-end-chords'||suffix==='-bridge-head-cycle'||suffix==='-row-spur-hooks'||suffix==='-mass-shaft-path'||suffix==='-system-boundaries'||suffix==='-row-boundaries'||suffix==='-inner-boundaries'||suffix==='-shaft-chord-branches'||suffix==='-shaft-fork-return'||suffix==='-shaft-cycle-chords'||suffix==='-clef-spines'||suffix==='-shaft-continuation'||suffix==='-detached-ledger'||suffix==='-boundary-loops'||suffix==='-shaft-boundaries'||suffix==='-fork-boundaries'||suffix==='-beam-window'||suffix==='-beam-corner'||suffix==='-row-chord-leaves'||suffix==='-beam-head-forks'||suffix==='-flag-shaft-gap'||suffix==='-flag-shaft-circuit'||suffix==='-beam-union'||suffix==='-beam-endpoints'||suffix==='-beam-open-cell'||suffix==='-row-sprout'||suffix==='-row-lobe'||suffix==='-beam-mass-span'||suffix==='-beam-through-tip'||suffix==='-beam-chord-ports'||suffix==='-beam-face-owner'||suffix==='-beam-chord-axis'||suffix==='-bridge-path'||suffix==='-beam-tip-links'||suffix==='-beam-row-trace'||suffix==='-ledger-flag-boundary'||suffix==='-row-crossing-bars'||suffix==='-opposed-rows'||suffix==='-ledger-obligation'||suffix==='-ledger-fragments'||suffix==='-pen-transfer'||suffix==='-pen-ledgers'||suffix==='-pen-staff'){
		const {domains}=require('./beam-domains')
		output.beamDomains=domains(ctx.r,output.groups)
		const ids=output.beamDomains.flatMap(d=>d.beams.filter(b=>d.solutions.some(q=>!q.required.includes(b.id))).map(b=>b.id))
		const paths=require('./beam-port-paths').paths(ctx,im,ids)
		output.inkDomains=domains(ctx.r,output.groups,paths)
	}
	if(suffix==='-row-tip'||suffix==='-flank-dots'||suffix==='-port-hooks'||suffix==='-port-ownership'||suffix==='-circuit-hooks'||suffix==='-return-hooks'||suffix==='-paired-cycle-hooks'||suffix==='-rim-hooks'||suffix==='-shaft-end-hooks'||suffix==='-row-fork-hooks'||suffix==='-split-tip-hooks'||suffix==='-open-fork-hooks'||suffix==='-terminal-arm-hooks'||suffix==='-row-loop-hooks'||suffix==='-loop-chord-arm'||suffix==='-flag-loop-pair'||suffix==='-flag-open-pair'||suffix==='-beam-end-conflict'||suffix==='-beam-end-chords'||suffix==='-bridge-head-cycle'||suffix==='-row-spur-hooks'||suffix==='-mass-shaft-path'||suffix==='-system-boundaries'||suffix==='-row-boundaries'||suffix==='-inner-boundaries'||suffix==='-shaft-chord-branches'||suffix==='-shaft-fork-return'||suffix==='-shaft-cycle-chords'||suffix==='-clef-spines'||suffix==='-shaft-continuation'||suffix==='-detached-ledger'||suffix==='-boundary-loops'||suffix==='-shaft-boundaries'||suffix==='-fork-boundaries'||suffix==='-beam-window'||suffix==='-beam-corner'||suffix==='-row-chord-leaves'||suffix==='-beam-head-forks'||suffix==='-flag-shaft-gap'||suffix==='-flag-shaft-circuit'||suffix==='-beam-union'||suffix==='-beam-endpoints'||suffix==='-beam-open-cell'||suffix==='-row-sprout'||suffix==='-row-lobe'||suffix==='-beam-mass-span'||suffix==='-beam-through-tip'||suffix==='-beam-chord-ports'||suffix==='-beam-face-owner'||suffix==='-beam-chord-axis'||suffix==='-bridge-path'||suffix==='-beam-tip-links'||suffix==='-beam-row-trace'||suffix==='-ledger-flag-boundary'||suffix==='-row-crossing-bars'||suffix==='-opposed-rows'||suffix==='-ledger-obligation'||suffix==='-ledger-fragments'||suffix==='-pen-transfer'||suffix==='-pen-ledgers'||suffix==='-pen-staff'){
		const {solve}=require('./augmentation')
		output.augmentation=output.groups.filter(g=>g.events.length).map(g=>({members:g.members,result:solve(g,ctx.r.signals)}))
	}
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(output,null,'\t'))
}
