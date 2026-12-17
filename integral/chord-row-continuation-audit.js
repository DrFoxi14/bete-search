'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {review,project}=require('./chord-row-continuation')
const {resolve,models}=require('./score-system')
const root='data/int-results/',src=root+'integral-island-signs'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
const dest=root+'integral-chord-continuations'
fs.mkdirSync(dest,{recursive:true})
const totals={pages:0,main:0,missing:0,candidates:0,cuts:0,crossings:0,solverChecks:0,signs:0}
for(const page of pages){
	const input=read(src+'/'+page),before=JSON.stringify(input)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),ink=im.v.slice()
	const result=review(input,im),g=input.res.graph
	assert.deepEqual(result,read(root+'score-pen-row-contact/'+page+'.review').chordContinuations)
	assert(result.conditional&&!result.reconstructed)
	const trace={},metrics=evalPage(page,src,trace)
	totals.pages++
	totals.main+=metrics.heads.gtMain
	totals.missing+=metrics.heads.gtMain-metrics.heads.tpMain
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const used=new Set(trace.heads.map(([,id])=>id))
	for(const q of result.candidates){
		const hits=nodes.filter(n=>n.cls.startsWith('notehead')&&maskAt(n,Math.round(q.x),Math.round(q.y)))
		assert.equal(hits.length,1,page)
		const [head]=hits,stem=byId.get(new Map(trace.stems).get(q.stem))
		assert.equal(head.cls,'noteheadFull')
		assert(!used.has(head.id))
		used.add(head.id)
		assert(stem?.cls==='stem'&&head.out.includes(stem.id)&&stem.in.includes(head.id))
		assert(metrics.clefTruth.some(t=>t.staff===q.staff&&head.out.includes(t.gt)))
		totals.candidates++
		console.log(page,head.id,stem.id,q.mass??q.branch)
		function cut(points){
			const copy={...im,v:im.v.slice()}
			for(const [x,y] of points)copy.v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!review(input,copy).candidates.some(t=>q.via==='leaf'?t.branch===q.branch:t.mass===q.mass))
			totals.cuts++
		}
		for(const i of q.edges)cut(g.edges[i].points)
		for(const c of q.crossings){
			totals.crossings++
			for(const i of c.arms)cut(g.edges[i].points.slice(1,-1))
		}
		if(q.mass!==undefined)cut(g.masses[q.mass].runs.map(([y,x])=>[x,y]))
	}
	const next=project(input,result,im)
	const old=input.relations.links.accidentalHead,links=next.relations.links.accidentalHead
	assert.deepEqual(links.slice(0,old.length),old)
	for(const q of links.slice(old.length)){
		const h=next.relations.heads.find(h=>h.id===q.head)
		assert(h?.source==='chord-row-continuation'&&h.hypothesis&&q.hypothesis)
		const sign=next.relations.symbols.find(s=>s.id===q.symbol)
		const copy={...im,v:im.v.slice()}
		for(const i of sign.edges)for(const [x,y] of g.edges[i].points)copy.v[Math.round(y)*im.width+Math.round(x)]=0
		const reduced=project(input,review(input,copy),copy)
		assert(!reduced.relations.links.accidentalHead.some(t=>t.symbol===q.symbol))
		totals.signs++
	}
	if(result.candidates.length)assert.throws(()=>project(next,result,im),/Stale/)
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(next))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	const after={},updated=evalPage(page,dest,after)
	assert.equal(updated.heads.tpMain,metrics.heads.tpMain+result.candidates.length)
	assert.deepEqual(updated.heads.fp,metrics.heads.fp)
	const mapping=new Map(after.heads)
	for(const [i,j] of trace.heads)assert.equal(mapping.get(i),j)
	for(const pair of metrics.headStem.foundIds)assert(updated.headStem.foundIds.includes(pair))
	assert.equal(updated.headStem.foundIds.length,metrics.headStem.foundIds.length+result.candidates.length)
	// Only the affected chord's support and its ownership window may expand.
	for(const model of models){
		const run=t=>resolve(t,model.allowUnlinked,model.reviewFill)
		const a=run(input),b=run(next)
		const additions=next.relations.heads.slice(input.relations.heads.length)
		for(const h of additions){
			const i=a.vars.findIndex(v=>v.kind==='stem'&&v.ref===h.proof.stem)
			assert(i>=0)
			const x=a.vars[i],y=b.vars[i]
			assert(y.lo<=x.lo&&y.hi>=x.hi)
			a.vars[i]={...x,heads:x.heads.concat(h.id),lo:y.lo,hi:y.hi}
			for(const t of a.open)if(t.reason==='chord-ownership'&&t.ref===x.ref){
				assert.deepEqual(t.range,[x.lo,x.hi])
				t.range=[y.lo,y.hi]
			}
		}
		assert.deepEqual(b,a)
		totals.solverChecks++
	}
	assert.equal(JSON.stringify(input),before)
	assert.deepEqual(im.v,ink)
}
console.log(totals)
