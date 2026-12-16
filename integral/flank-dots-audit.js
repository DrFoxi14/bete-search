'use strict'
const assert=require('assert/strict')
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {sampled}=require('./anchor-cycle')
const {stages}=require('./beam-stages').select('flank-dots')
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
		assert.equal(t.kind,'punct-pe-contur-ambiguu')
		const p=t.proof,h=byId.get(heads.get(p.head)),s=byId.get(stems.get(p.stem))
		assert(h.out.includes(s.id)&&s.in.includes(h.id))
		assert(byId.get(heads.get(p.next)).out.includes(stems.get(p.nextStem)))
		const {d:axis,n:normal}=next.input.relations.frame
		const pixels=p.flanks.flat().map(([u,v])=>[0,1].map(i=>Math.round(axis[i]*u+normal[i]*v)))
		assert.equal(new Set(pixels.map(q=>q.join())).size,pixels.length)
		const dots=nodes.filter(n=>n.cls==='augmentationDot'&&pixels.some(q=>maskAt(n,...q)))
		assert.equal(dots.length,1)
		const [d]=dots
		assert(pixels.every(q=>maskAt(d,...q)))
		assert(h.out.includes(d.id)&&d.in.includes(h.id))
		assert(!old.e.dots.foundIds.includes(d.id))
		const pts=points(p.edge)
		const first=pts.findIndex(q=>maskAt(d,...q)),last=pts.findLastIndex(q=>maskAt(d,...q))
		assert(first>0&&last<pts.length-1)
		const through=pts.slice(first,last+1)
		assert(through.every(q=>maskAt(d,...q)))
		const rows=nodes.filter(n=>n.cls==='staffLine'&&maskAt(n,...pts[first-1])&&maskAt(n,...pts[last+1]))
		assert.equal(rows.length,1)
		const [row]=rows
		assert(!report.some(v=>v.page===page&&v.dot===d.id))
		report.push({page,head:h.id,stem:s.id,dot:d.id,row:row.id,pixels:pixels.length,through:through.length,shared:pts.filter(q=>maskAt(row,...q)&&maskAt(d,...q)).length})
	}
}
assert(report.length)
fs.writeFileSync(root+'flank-dots.json',JSON.stringify(report,null,'\t'))
console.log(report)
