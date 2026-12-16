'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('row-lobe')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const report=[]
for(const page of pages){
	const [a,b]=stages.map(s=>{
		const dir='integral-'+s,trace={},e=evalPage(page,root+dir,trace)
		return {e,trace,input:read(dir+'/'+page)}
	})
	const r=b.input.relations,g=b.input.res.graph
	const changes=r.signals.slice(a.input.relations.signals.length)
	for(const t of changes.reverse()){
		assert.equal(r.signals.pop(),t)
		assert.equal(t.kind,'punct-pe-contur-ambiguu')
		assert(t.hypothesis&&t.dots===1&&t.readings.includes('fără punct'))
		const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		const p=t.proof,H=new Map(b.trace.heads),S=new Map(b.trace.stems)
		const h=byId.get(H.get(p.head))
		assert(h.out.includes(S.get(p.stem)))
		const lobe=g.masses[p.mass].lobes[p.lobe]
		const pts=[[lobe.x,lobe.y]]
		const hits=[...byId.values()].filter(n=>n.cls==='augmentationDot').map(n=>({
			id:n.id,hits:pts.filter(([x,y])=>maskAt(n,Math.round(x),Math.round(y))).length
		})).filter(q=>q.hits)
		assert(hits.length)
		for(const q of hits)assert(h.out.includes(q.id)&&byId.get(q.id).in.includes(h.id))
		const first=byId.get(hits[0].id)
		for(const q of hits.slice(1)){
			const n=byId.get(q.id)
			for(const k of ['left','top','w','h','mask','in'])assert.deepEqual(n[k],first[k])
		}
		report.push({page,head:h.id,mass:p.mass,lobe:p.lobe,samples:pts.length,hits})
	}
	assert.deepEqual(a,b)
}
assert(report.length)
const [before,after]=stages.map(s=>read('rhythm-census-'+s))
assert.deepEqual(before.sum,after.sum)
assert.deepEqual(before.reference,after.reference)
fs.writeFileSync(root+name+'.json',JSON.stringify(report,null,'\t'))
console.log(report)
