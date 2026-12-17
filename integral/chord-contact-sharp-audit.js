'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {review,project}=require('./chord-contact-sharp')
const {resolve,models}=require('./score-system')
const root='data/int-results/',src=root+'integral-chord-continuations',dest=root+'integral-chord-contacts'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const totals={pages:0,retained:0,added:0,cuts:0,solverChecks:0,restored:0,contextEdges:0}
for(const page of pages){
	const input=read(src+'/'+page),prior=JSON.stringify(input),{relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),ink=im.v.slice()
	const proof=read(root+'score-pen-row-contact/'+page+'.review').contactSharps
	assert.deepEqual(review(input,im),proof)
	assert(proof.conditional&&!proof.reconstructed)
	const next=project(input,proof,im),links=r.links.accidentalHead
	assert.deepEqual(next.relations.links.accidentalHead.slice(0,links.length),links)
	assert.equal(next.relations.links.accidentalHead.length,links.length+proof.claims.length)
	assert.deepEqual(next.relations.symbols.slice(0,r.symbols.length),r.symbols)
	totals.retained+=links.length
	const trace={},before=evalPage(page,src,trace)
	const {nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const hidden={...input,relations:{...r,links:{...r.links,accidentalHead:[]},
		symbols:r.symbols.filter(s=>!links.some(t=>t.symbol===s.id))}}
	for(const q of review(hidden,im).claims){
		const owner=new Map(trace.heads).get(q.head)
		const marks=nodes.filter(n=>n.cls.startsWith('accidental')&&q.edges.some(i=>g.edges[i].points.some(
			([x,y])=>maskAt(n,Math.round(x),Math.round(y)))))
		assert.equal(marks.length,1)
		assert(marks[0].cls==='accidentalSharp'&&marks[0].in.includes(owner))
		if(links.some(t=>t.head===q.head))totals.restored++
	}
	if(proof.claims.length)assert.throws(()=>project(next,proof,im),/Stale/)
	for(const q of proof.claims){
		const owner=new Map(trace.heads).get(q.head)
		const marks=nodes.filter(n=>n.cls.startsWith('accidental')&&q.edges.some(i=>g.edges[i].points.some(
			([x,y])=>maskAt(n,Math.round(x),Math.round(y)))))
		assert.equal(marks.length,1)
		const [mark]=marks
		assert.equal(mark.cls,'accidentalSharp')
		assert(mark.in.includes(owner))
		const symbol=next.relations.symbols.find(t=>t.proof===q)
		assert(symbol.edges.includes(q.contact))
		for(const i of symbol.edges)assert(g.edges[i].points.some(([x,y])=>maskAt(mark,Math.round(x),Math.round(y))),page+'/'+i)
		totals.contextEdges+=q.edges.length-symbol.edges.length
		assert.equal(q.tips.length,7)
		for(const id of q.tips){
			const t=g.nodes[id]
			assert(maskAt(mark,Math.round(t.x),Math.round(t.y)),page+'/'+id)
		}
		function remove(points){
			const copy={...im,v:im.v.slice()}
			for(const [x,y] of points)copy.v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!review(input,copy).claims.some(t=>t.head===q.head))
			totals.cuts++
		}
		remove(g.edges[q.contact].points)
		remove(q.path)
		for(const id of q.tips)remove(g.nodes[id].pixels)
		console.log(page,mark.id,owner,q.faces)
		totals.added++
	}
	for(const m of models){
		const run=i=>resolve(i,m.allowUnlinked,m.reviewFill)
		assert.deepEqual(run(next),run(input))
		totals.solverChecks++
	}
	assert.equal(JSON.stringify(input),prior)
	assert.deepEqual(im.v,ink)
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(next))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	assert.deepEqual(evalPage(page,dest,{}),before)
	totals.pages++
}
console.log(totals)
