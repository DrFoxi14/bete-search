'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {candidates,apply}=require('./pen-clef-column')
const read=p=>JSON.parse(fs.readFileSync('data/int-results/'+p+'.json'))
const stages=require('./pen-flag-stages').pair('pen-clef-column')
const stats={pages:0,groups:0,heads:0,stems:0,centres:0,cuts:0}
for(const page of pages){
	const [a,b]=stages.map(k=>read('integral-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im)
	stats.pages++
	if(!proofs.length){
		assert.deepEqual(a,b)
		continue
	}
	const {nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const history=read('score-'+stages[0]+'/'+page+'.evidence')
	const retired=read('score-'+stages[1]+'/'+page+'.retired')
	for(const useInkPaths of [false,true]){
		const [before,after]=stages.map(k=>evalPage(page,'data/int-results/integral-'+k,null,{useInkPaths}))
		for(const key of ['heads','stems']){
			const old=before[key].fp.map(t=>t.id)
			const removed=proofs.flatMap(p=>p[key])
			assert(removed.every(id=>old.includes(id)))
			assert.deepEqual(after[key].fp.map(t=>t.id),old.filter(i=>!removed.includes(i)))
		}
	}
	for(const p of proofs){
		stats.groups++
		const stems=a.relations.stems.filter(s=>p.stems.includes(s.id))
		const ink=(n,[x,y])=>maskAt(n,Math.round(x),Math.round(y))
		const clefs=nodes.filter(n=>n.cls.endsWith('Clef')&&stems.every(s=>ink(n,s.headPoint)&&ink(n,s.freePoint)))
		assert.equal(clefs.length,1,page)
		for(const h of a.relations.heads.filter(h=>p.heads.includes(h.id))){
			stats.heads++
			if(ink(clefs[0],[h.x,h.y]))stats.centres++
		}
		for(const s of stems){
			stats.stems++
			const saved=retired.find(t=>t.source==='pen-clef-column'&&t.event.stem===s.id)
			assert.deepEqual(saved.event,history.find(e=>e.stem===s.id))
			const sym=b.relations.symbols.find(t=>t.id===saved.symbol)
			assert(sym.hypothesis&&sym.duration===null&&sym.kind==='semn-antet')
			s.beams.push(-1)
			assert(!candidates(a,im).some(q=>q.staff===p.staff))
			s.beams.pop()
		}
		for(const id of p.roots.flatMap(t=>t.edges)){
			const v=im.v.slice()
			for(const [x,y] of a.res.graph.edges[id].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a,{...im,v}).some(q=>q.staff===p.staff))
			stats.cuts++
		}
		console.log(page,p.staff,p.heads,p.stems,clefs[0].cls)
		apply(a,p)
	}
	if(a.brain){
		a.priorBrain=a.brain
		delete a.brain
	}
	assert.deepEqual(a,b)
	assert.deepEqual(candidates(a,im),[])
}
assert.equal(stats.pages,15)
console.log(stats)
