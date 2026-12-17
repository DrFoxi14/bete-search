'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {candidates,apply}=require('./pen-header-column')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const stages=require('./pen-flag-stages').pair('pen-header-column')
const stats={pages:0,groups:0,marks:0,cuts:0,competing:0}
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
	const marks=proofs.flatMap(p=>p.marks)
	for(const useInkPaths of [false,true]){
		const [before,after]=stages.map(k=>evalPage(page,root+'integral-'+k,null,{useInkPaths}))
		for(const key of ['heads','stems']){
			const old=before[key].fp.map(t=>t.id)
			const removed=marks.map(t=>key==='heads'?t.head:t.stem)
			assert(removed.every(id=>old.includes(id)))
			assert.deepEqual(after[key].fp.map(t=>t.id),old.filter(i=>!removed.includes(i)))
		}
	}
	for(const p of proofs){
		stats.groups++
		const signatures=new Map()
		for(const m of p.marks){
			const s=a.relations.stems.find(t=>t.id===m.stem),h=a.relations.heads.find(t=>t.id===m.head)
			const points=[[h.x,h.y],s.headPoint,s.freePoint]
			const owners=nodes.filter(n=>points.every(([x,y])=>maskAt(n,Math.round(x),Math.round(y))))
			const nums=owners.filter(t=>t.cls.startsWith('numeral')),sig=owners.filter(t=>t.cls==='timeSignature')
			assert.equal(nums.length,1)
			assert.equal(sig.length,1)
			if(signatures.has(m.staff))assert.equal(signatures.get(m.staff),sig[0].id)
			signatures.set(m.staff,sig[0].id)
			const saved=retired.find(t=>t.source==='pen-header-column'&&t.head===m.head)
			assert.deepEqual(saved.event,history.find(e=>e.stem===s.id))
			const sym=b.relations.symbols.find(t=>t.id===saved.symbol)
			assert(sym.hypothesis&&sym.duration===null&&sym.kind==='semn-antet')
			const v=im.v.slice()
			for(const [x,y] of a.res.graph.edges[m.root].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a,{...im,v}).some(q=>q.marks.some(t=>t.head===m.head)))
			stats.cuts++
			s.beams.push(-1)
			assert(!candidates(a,im).some(q=>q.marks.some(t=>t.head===m.head)))
			s.beams.pop()
			stats.competing++
			stats.marks++
		}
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
