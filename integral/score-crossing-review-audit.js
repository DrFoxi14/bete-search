'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {crossingReview}=require('./score-crossing-review')
const dir='data/int-results/integral-pen-detached-conflict'
const read=file=>JSON.parse(fs.readFileSync(file+'.json'))
const counts={pages:0,whole:0,stemless:0,hollow:0,branches:0,verifiedPairs:0,interruptions:0,wrongLinks:0}
assert.equal(pages.length,15)
for(const page of pages){
	counts.pages++
	const input=read(dir+'/'+page),{relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const prefix='data/int-results/score-pen-detached-conflict/'+page
	const model=read(prefix+'.fill'),review=read(prefix+'.review').crossing
	assert.deepEqual(review,crossingReview(input,im,model))
	assert(review.conditional&&!review.reconstructed)
	const t={ledgerIds:[]},metrics=evalPage(page,dir,t)
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const heads=new Map(t.heads),stems=new Map(t.stems)
	for(const n of nodes.filter(v=>v.cls==='noteheadWhole')){
		counts.whole++
		const h=r.heads.find(q=>heads.get(q.id)===n.id)
		if(!h||h.stems.length)continue
		counts.stemless++
		if(h.hollow)counts.hollow++
	}
	for(const ex of metrics.headStem.wrongEx){
		const s=byId.get(ex.gtStem)
		const shared=r.links.headStem.filter(v=>v.stemId===ex.stem).map(v=>byId.get(heads.get(v.headId))).filter(Boolean)
		const contacts=shared.map(n=>{
			let pixels=0
			for(let y=n.top;y<n.top+n.h;y++)for(let x=n.left;x<n.left+n.w;x++)if(maskAt(n,x,y)&&maskAt(s,x,y))pixels++
			return {id:n.id,pixels,linked:n.out.includes(s.id),beams:n.out.filter(i=>byId.get(i).cls==='beam')}
		})
		console.log(page,s.id,JSON.stringify(contacts))
		counts.wrongLinks++
	}
	for(const {proof:p,alternatives,unit} of review.branches){
		counts.branches++
		const h=byId.get(heads.get(p.head)),terminal=byId.get(heads.get(p.terminal))
		assert.equal(h.cls,'noteheadWhole')
		assert.equal(terminal.cls,'noteheadHalf')
		assert(terminal.out.includes(stems.get(p.stem)))
		assert(!h.out.some(i=>byId.get(i).cls==='stem'))
		const onStaff=metrics.clefTruth.find(q=>q.staff===p.staff&&q.strict)
		assert(onStaff&&[h,terminal].every(n=>n.out.includes(onStaff.gt)))
		const dots=n=>n.out.map(i=>byId.get(i)).filter(q=>q.cls==='augmentationDot')
		assert.equal(dots(h).length,1)
		assert.equal(dots(terminal).length,1)
		const dot=dots(h)[0]
		assert.notEqual(dot.id,dots(terminal)[0].id)
		for(const id of p.rays){
			const edge=g.edges[id]
			assert(edge.points.length&&edge.points.every(([x,y])=>maskAt(dot,Math.round(x),Math.round(y))))
		}
		const mass=r.signals.find(t=>t.kind==='punct-ambiguu'&&t.heads.includes(p.terminal)&&t.proof?.kind==='masă')
		assert(mass&&maskAt(dots(terminal)[0],Math.round(mass.proof.x),Math.round(mass.proof.y)))
		assert(alternatives.some(q=>q.loop.dot&&q.terminal.dots===1&&BigInt(q.loop.ticks)===6n*BigInt(unit)&&BigInt(q.terminal.ticks)===3n*BigInt(unit)))
		assert(alternatives.some(q=>!q.loop.dot&&q.terminal.dots===0))
		counts.verifiedPairs++
		for(const i of p.edges){
			const v=im.v.slice()
			for(const [x,y] of g.edges[i].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!crossingReview(input,{...im,v},model).branches.some(q=>q.proof.head===p.head))
			counts.interruptions++
		}
	}
}
console.log(counts)
