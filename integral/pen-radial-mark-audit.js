'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {candidates,apply}=require('./pen-radial-mark')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const found=[],totals=[{},{}]
assert.equal(pages.length,15)
for(const page of pages){
	const stages=['interstaff-mark','radial-mark']
	const [a,b]=stages.map(k=>read('integral-pen-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im),traces=[{ledgerIds:[]},{ledgerIds:[]}]
	const [before,after]=stages.map((k,i)=>{
		const t=evalPage(page,root+'integral-pen-'+k,traces[i],{useInkPaths:true})
		for(const [key,value] of Object.entries({ledgers:t.ledgers.found,ledgerFP:t.ledgers.fp.length,heads:t.heads.tpMain,headFP:t.heads.fp.length,stems:t.stems.found,
			stemFP:t.stems.fp.length,links:t.headStem.recalled,wrong:t.headStem.wrong,contacts:t.stemBeam.recalled,
			contactErrors:t.stemBeam.wrong}))totals[i][key]=(totals[i][key]||0)+value
		return t
	})
	for(const k of ['bars','beams','dots','flags'])assert.deepEqual(before[k],after[k])
	for(const k of ['heads','stems','ledgerIds'])assert.deepEqual(traces[0][k],traces[1][k])
	for(const k of ['headStem','stemBeam']){
		assert.deepEqual(before[k].foundIds,after[k].foundIds)
		assert.equal(before[k].wrong,after[k].wrong)
	}
	for(const p of proofs){
		const h=before.heads.fp.find(t=>t.id===p.head),s=before.stems.fp.find(t=>t.id===p.stem)
		assert(h&&s)
		assert(p.ledger.every(id=>before.ledgers.fp.some(t=>t.id===id)))
		assert(p.ledger.every(id=>!after.ledgers.fp.some(t=>t.id===id)))
		found.push({page,head:h.src,stem:s.src})
		for(const k of p.edges){
			const v=im.v.slice()
			for(const [x,y] of a.res.graph.edges[k].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a,{...im,v}).some(t=>t.stem===p.stem))
		}
		apply(a,p)
		const r=a.relations
		assert(!r.beams.some(t=>t.stems.includes(p.stem)))
		assert(!r.beamGroups.some(t=>t.includes(p.stem)))
		assert(!r.links.headStem.some(t=>t.stemId===p.stem||t.headId===p.head))
		assert(!r.links.beamStem.some(t=>t.stemId===p.stem))
	}
	if(proofs.length&&a.brain){
		assert(!a.priorBrain)
		a.priorBrain=a.brain
		delete a.brain
	}
	assert.deepEqual(a,b)
}
console.log({totals,found})
