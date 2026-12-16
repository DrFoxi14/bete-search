'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {candidates,apply}=require('./pen-row-circuit')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const found=[],totals=[{},{}]
assert.equal(pages.length,15)
for(const page of pages){
	const stages=['shaft-end','row-circuit']
	const [a,b]=stages.map(k=>read('integral-pen-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im)
	const [before,after]=stages.map((k,i)=>{
		const t=evalPage(page,root+'integral-pen-'+k,{}, {useInkPaths:true})
		const n=totals[i]
		for(const [key,value] of Object.entries({beams:t.beams.found,fp:t.beams.fp.length,contacts:t.stemBeam.recalled,
			wrong:t.stemBeam.wrong,unverifiable:t.stemBeam.unverifiable,wrongCount:t.stemBeam.beamCount.wrong}))
			n[key]=(n[key]||0)+value
		return t
	})
	for(const k of ['bars','heads','stems','headStem','dots','flags','ledgers'])assert.deepEqual(before[k],after[k])
	for(const k of ['beams','stemBeam'])assert(before[k].foundIds.every(id=>after[k].foundIds.includes(id)))
	assert.equal(after.beams.found,before.beams.found+proofs.length)
	assert.deepEqual(after.beams.fp,before.beams.fp)
	assert.equal(after.stemBeam.recalled,before.stemBeam.recalled+proofs.flatMap(p=>p.stems).length)
	assert.equal(after.stemBeam.wrong,before.stemBeam.wrong)
	assert.equal(after.stemBeam.unverifiable,before.stemBeam.unverifiable)
	if(proofs.length){
		found.push({page,contacts:after.stemBeam.foundIds.filter(i=>!before.stemBeam.foundIds.includes(i))})
		for(const p of proofs){
			for(const k of p.edges){
				const v=im.v.slice()
				for(const [x,y] of a.res.graph.edges[k].points)v[Math.round(y)*im.width+Math.round(x)]=0
				assert(!candidates(a,{...im,v}).some(t=>t.line===p.line))
			}
			apply(a,p)
			const r=a.relations,beam=r.beams.at(-1)
			for(const id of beam.stems){
				assert(r.stems.find(s=>s.id===id).beams.includes(beam.id))
				assert.equal(r.links.beamStem.filter(t=>t.beamId===beam.id&&t.stemId===id).length,1)
			}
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
