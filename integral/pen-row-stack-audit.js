'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {candidates,apply}=require('./pen-row-stack')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const found=[],totals=[{},{}]
assert.equal(pages.length,15)
for(const page of pages){
	const stages=['radial-mark','row-stack']
	const [a,b]=stages.map(k=>read('integral-pen-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im),traces=[{},{}]
	const [before,after]=stages.map((k,i)=>{
		const t=evalPage(page,root+'integral-pen-'+k,traces[i],{useInkPaths:true})
		for(const [key,value] of Object.entries({heads:t.heads.tpMain,headFP:t.heads.fp.length,stems:t.stems.found,
			stemFP:t.stems.fp.length,links:t.headStem.recalled,wrong:t.headStem.wrong,flags:t.flags.found,flagFP:t.flags.fp}))
			totals[i][key]=(totals[i][key]||0)+value
		return t
	})
	for(const k of ['bars','beams','dots','ledgers'])assert.deepEqual(before[k],after[k])
	for(const k of ['heads','stems']){
		const current=new Map(traces[1][k])
		for(const [id,ref] of traces[0][k])assert.equal(current.get(id),ref)
		assert.deepEqual(before[k].fp,after[k].fp)
	}
	for(const k of ['headStem','stemBeam','flags'])assert(before[k].foundIds.every(i=>after[k].foundIds.includes(i)))
	assert.equal(before.headStem.wrong,after.headStem.wrong)
	assert.equal(before.stemBeam.wrong,after.stemBeam.wrong)
	assert(after.flags.fp<=before.flags.fp)
	const added=proofs.flatMap(p=>p.heads).length
	assert.equal(after.heads.tpMain,before.heads.tpMain+added)
	assert.equal(after.headStem.recalled,before.headStem.recalled+added)
	assert.equal(after.stems.found,before.stems.found+proofs.filter(p=>p.stem==null).length)
	if(proofs.length){
		const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		for(const p of proofs){
			for(const k of p.edges){
				const v=im.v.slice()
				for(const [x,y] of a.res.graph.edges[k].points)v[Math.round(y)*im.width+Math.round(x)]=0
				assert(!candidates(a,{...im,v}).some(t=>t.line===p.line))
			}
			apply(a,p)
			const r=a.relations,signal=r.signals.at(-1),id=signal.stems[0]
			const stem=gt.byId.get(new Map(traces[1].stems).get(id))
			const heads=signal.heads.map(i=>{
				const h=r.heads.find(q=>q.id===i),n=gt.byId.get(new Map(traces[1].heads).get(i))
				assert(maskAt(n,Math.round(h.x),Math.round(h.y)))
				assert(n.out.includes(stem.id))
				assert(h.stems.includes(id))
				assert.equal(r.links.headStem.filter(t=>t.headId===i&&t.stemId===id).length,1)
				return n.id
			})
			assert.deepEqual(heads.sort(),stem.in.filter(i=>gt.byId.get(i).cls.startsWith('notehead')).sort())
			found.push({page,stem:stem.id,heads})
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
