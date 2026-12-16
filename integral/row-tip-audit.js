'use strict'
const assert=require('assert/strict')
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {sampled}=require('./anchor-cycle')
const {stages}=require('./beam-stages').select('row-tip')
const root='data/int-results/'
const report=[]
for(const page of pages){
	const [old,next]=stages.map(stage=>{
		const dir=root+'integral-'+stage
		const trace={},e=evalPage(page,dir,trace)
		return {trace,e,input:JSON.parse(fs.readFileSync(dir+'/'+page+'.json'))}
	})
	const added=next.input.relations.signals.splice(old.input.relations.signals.length)
	assert.deepEqual(next,old)
	if(!added.length)continue
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const g=next.input.res.graph
	const points=id=>sampled(g.edges.find(e=>e.id===id)).points.map(p=>p.map(Math.round))
	const heads=new Map(old.trace.heads),stems=new Map(old.trace.stems)
	for(const t of added){
		assert.equal(t.kind,'punct-pe-ramură-ambiguu')
		const p=t.proof,h=byId.get(heads.get(p.head)),s=byId.get(stems.get(p.stem))
		assert(h.out.includes(s.id)&&s.in.includes(h.id))
		assert(byId.get(heads.get(p.next)).out.includes(stems.get(p.nextStem)))
		const [tip,left,right,back,...path]=p.edges.map(points)
		const hits=(n,pts)=>pts.filter(q=>maskAt(n,...q)).length
		const dots=nodes.filter(n=>n.cls==='augmentationDot'&&hits(n,tip))
		assert.equal(dots.length,1)
		const [d]=dots
		assert(h.out.includes(d.id)&&d.in.includes(h.id))
		assert(!old.e.dots.foundIds.includes(d.id))
		const rows=nodes.filter(n=>n.cls==='staffLine'&&hits(n,left)&&hits(n,right))
		assert.equal(rows.length,1)
		const [row]=rows
		assert(tip.every(q=>maskAt(d,...q)||maskAt(row,...q)))
		assert(left.every(q=>maskAt(h,...q)||maskAt(row,...q)))
		assert(back.every(q=>maskAt(h,...q)))
		assert(path.flat().every(q=>maskAt(h,...q)||maskAt(s,...q)))
		assert(path.at(-1).every(q=>maskAt(s,...q)))
		assert(!report.some(v=>v.page===page&&v.dot===d.id))
		report.push({page,head:h.id,stem:s.id,dot:d.id,row:row.id,samples:tip.length,hits:hits(d,tip)})
	}
}
assert(report.length)
fs.writeFileSync(root+'row-tip.json',JSON.stringify(report,null,'\t'))
console.log(report)
