'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {candidates,apply}=require('./pen-beam-cell')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const found=[],totals=[{},{}]
assert.equal(pages.length,15)
for(const page of pages){
	const stages=['loose-fork','beam-cell']
	const [a,b]=stages.map(k=>read('integral-pen-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im),traces=[{ledgerIds:[]},{ledgerIds:[]}]
	const [before,after]=stages.map((k,i)=>{
		const t=evalPage(page,root+'integral-pen-'+k,traces[i],{useInkPaths:true})
		for(const [key,value] of Object.entries({contacts:t.stemBeam.recalled,wrongBeam:t.stemBeam.wrong,heads:t.heads.tpMain,headFP:t.heads.fp.length,stems:t.stems.found,
			stemFP:t.stems.fp.length,links:t.headStem.recalled,wrong:t.headStem.wrong,beams:t.beams.found,beamFP:t.beams.fp.length,
			ledgers:t.ledgers.found,ledgerFP:t.ledgers.fp.length}))totals[i][key]=(totals[i][key]||0)+value
		return t
	})
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	for(const k of ['bars','dots','flags'])assert.deepEqual(before[k],after[k])
	for(const k of ['heads','stems']){
		const current=new Map(traces[1][k])
		for(const [id,ref] of traces[0][k])assert.equal(current.get(id),ref)
		assert(after[k].fp.every(t=>before[k].fp.some(q=>q.id===t.id)))
	}
	assert.deepEqual(traces[0].ledgerIds,traces[1].ledgerIds)
	for(const k of ['headStem','stemBeam','beams'])assert(before[k].foundIds.every(i=>after[k].foundIds.includes(i)))
	assert.equal(before.headStem.wrong,after.headStem.wrong)
	assert.equal(before.stemBeam.wrong,after.stemBeam.wrong)
	const added=proofs.length
	assert.equal(after.heads.tpMain,before.heads.tpMain)
	assert.equal(after.headStem.recalled,before.headStem.recalled)
	assert.equal(after.stems.found,before.stems.found)
	assert.equal(after.stemBeam.recalled,before.stemBeam.recalled+added)
	assert.deepEqual(before.stemBeam.beamCount,after.stemBeam.beamCount)
	if(proofs.length){
		const m=read('score-pen-beam-cell/'+page+'.fill')
		assert.equal(after.heads.tpSmall,before.heads.tpSmall)
		for(const p of proofs){
			for(const k of p.edges){
				const v=im.v.slice()
				for(const [x,y] of a.res.graph.edges[k].points)v[Math.round(y)*im.width+Math.round(x)]=0
				assert(!candidates(a,{...im,v}).some(t=>t.stem===p.stem&&t.edges.includes(k)))
			}
			apply(a,p)
			const r=a.relations,signal=r.signals.at(-1)
			const stem=new Map(traces[1].stems).get(p.stem)
			const beams=new Map(traces[1].beams).get(p.beam)
			const owners=gt.byId.get(stem).in.map(i=>gt.byId.get(i)).filter(n=>n.cls.startsWith('notehead'))
			assert(owners.length&&beams.length===1&&owners.every(n=>n.out.includes(beams[0])))
			assert(signal.hypothesis&&r.links.beamStem.some(t=>t.stemId===p.stem&&t.beamId===p.beam&&t.contact==='gap'))
			const v=m.vars.find(t=>t.kind==='beam'&&t.ref===p.beam)
			const t=m.vars.find(t=>t.kind==='stem'&&t.ref===p.stem)
			assert.equal(t.duration,null)
			assert(v.retained.some(i=>v.choices[i].take&&v.choices[i].omitStem===p.stem))
			assert(v.retained.some(i=>v.choices[i].take&&v.choices[i].omitStem==null))
			for(const count of [signal.prior.stem.beams.length,signal.prior.stem.beams.length+1])
				assert(t.retained.some(i=>t.choices[i].count===count&&!t.choices[i].unlinked))
			found.push({page,stem,beams})
		}
		if(a.brain){
			assert(!a.priorBrain)
			a.priorBrain=a.brain
			delete a.brain
		}
	}
	assert.deepEqual(a,b)
}
console.dir({totals,found},{depth:null})
