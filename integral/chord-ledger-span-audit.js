'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {resolve,models}=require('./score-system')
const {review,project}=require('./chord-ledger-span')
const root='data/int-results/',src=root+'integral-chord-contacts'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
const totals={pages:0,ledgerHeads:0,located:0,before:0,after:0,added:0,cuts:0,solverChecks:0,
	outsideMissing:0,outsideExtra:0,restored:0}
for(const page of pages){
	const input=read(src+'/'+page),prior=JSON.stringify(input),{relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),ink=im.v.slice()
	const saved=read(root+'score-pen-row-contact/'+page+'.review'),trial=review(input,im)
	assert.deepEqual(trial,saved.ledgerSpans)
	assert(trial.conditional&&!trial.reconstructed)
	const next=project(input,trial,im)
	const trace={},ev=evalPage(page,src,trace),mapping=new Map(trace.heads)
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const lines=nodes.filter(t=>t.cls==='legerLine')
	const expected=t=>t.out.filter(i=>byId.get(i).cls==='legerLine')
	const main=nodes.filter(t=>/^notehead(Full|Half|Whole)$/.test(t.cls)&&expected(t).length)
	totals.ledgerHeads+=main.length
	const original=r.unexplained.filter(t=>t.class==='linie-suplimentară')
	const labels=new Map(original.map(t=>[t.id,lines.filter(n=>t.edges.some(i=>g.edges[i].points.some(
		([x,y])=>maskAt(n,Math.round(x),Math.round(y))))).map(n=>n.id)]))
	function inventory(graph,id){
		const fragments=graph.relations.unexplained.filter(t=>t.class==='linie-suplimentară'&&t.ledgerHeads?.includes(id))
		const ids=fragments.map(t=>labels.get(t.id))
		return {fragments,ids:new Set(ids.flat()),clear:ids.every(xs=>xs.length===1)}
	}
	for(const h of r.heads){
		const t=byId.get(mapping.get(h.id))
		if(!t)continue
		const a=inventory(input,h.id),b=inventory(next,h.id),ids=expected(t)
		const st=r.staves.find(s=>s.id===h.staff)
		const {d,n}=r.frame,u=h.x*d[0]+h.y*d[1],v=h.x*n[0]+h.y*n[1]
		if(st&&!saved.contactPosition.heads.some(p=>p.head===h.id)&&
			(st.rows.every(row=>row.a+row.b*u>v)||st.rows.every(row=>row.a+row.b*u<v))){
			if(ids.length&&!a.fragments.length)totals.outsideMissing++
			if(!ids.length&&a.fragments.length)totals.outsideExtra++
		}
		if(!main.includes(t))continue
		assert(ev.clefTruth.some(s=>s.staff===h.staff&&s.strict&&t.out.includes(s.gt)))
		totals.located++
		const exact=x=>x.clear&&ids.length===x.ids.size&&ids.every(j=>x.ids.has(j))
		if(exact(a)){totals.before++;assert(exact(b))}
		if(exact(b))totals.after++
	}
	// Hide one previously shared owner's links at a time, keeping every
	// physical fragment and the other owners in place.
	const shared=original.filter(t=>t.ledgerHeads?.length>1)
	for(const outer of new Set(shared.flatMap(t=>t.ledgerHeads))){
		const unexplained=r.unexplained.map(t=>shared.includes(t)?
			{...t,ledgerHeads:t.ledgerHeads.filter(id=>id!==outer)}:t)
		const blind=review({...input,relations:{...r,unexplained}},im)
		for(const q of blind.claims.filter(q=>q.outer===outer&&shared.some(t=>q.fragments.includes(t.id)))){
			const hits=q.fragments.map(i=>labels.get(i))
			assert(hits.every(t=>t.length===1)&&new Set(hits.flat()).size===1)
			const [[id]]=hits
			for(const head of [q.inner,outer])assert(byId.get(mapping.get(head))?.out.includes(id))
			totals.restored++
		}
	}
	for(const q of trial.claims){
		const [inner,outer]=[q.inner,q.outer].map(i=>byId.get(mapping.get(i)))
		const ids=q.fragments.map(i=>labels.get(i))
		assert(ids.every(xs=>xs.length===1)&&new Set(ids.flat()).size===1)
		const [[line]]=ids
		assert(inner.out.includes(line)&&outer.out.includes(line))
		assert(!inventory(input,q.outer).ids.has(line)&&inventory(next,q.outer).ids.has(line))
		const stem=new Map(trace.stems).get(q.stem)
		assert(inner.out.includes(stem)&&outer.out.includes(stem))
		assert.throws(()=>project(next,trial,im),/Stale/)
		for(const i of q.edges){
			const copy={...im,v:im.v.slice()}
			for(const [x,y] of g.edges[i].points)copy.v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!review(input,copy).claims.some(t=>t.outer===q.outer&&t.line===q.line))
			totals.cuts++
		}
		console.log(page,inner.id,outer.id,line)
		totals.added++
	}
	for(const m of models){
		const run=i=>resolve(i,m.allowUnlinked,m.reviewFill)
		assert.deepEqual(run(next),run(input))
		totals.solverChecks++
	}
	assert.equal(JSON.stringify(input),prior)
	assert.deepEqual(im.v,ink)
	totals.pages++
}
console.log(totals)
