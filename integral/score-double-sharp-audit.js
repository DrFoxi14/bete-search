'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {review,project}=require('./score-double-sharp')
const {resolve,models}=require('./score-system')
const {parse,maskAt}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const root='data/int-results/',src=root+'integral-loop-arms',dest=root+'integral-double-sharp'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const totals={pages:0,reference:0,cuts:0,added:0,full:0,partial:0,solverChecks:0,contacts:{}}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),ink=im.v.slice()
	const base=read(src+'/'+page),prior=JSON.stringify(base),trial=previous.doubleSharp
	const {relations:r,res:{graph:g}}=base
	assert.deepEqual(review(base,im),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const overlay=project(base,trial)
	assert.equal(JSON.stringify(base)===prior,true)
	assert.equal(JSON.stringify(require('./score-review-graph').withDoubleSharp(input,previous,im))===JSON.stringify(overlay),true)
	assert.deepEqual(im.v,ink)
	const links=r.links.accidentalHead,added=overlay.relations.links.accidentalHead.slice(links.length)
	const news=overlay.relations.symbols.slice(r.symbols.length)
	assert.equal(news.length,trial.claims.length)
	assert.equal(added.length,news.length)
	assert.deepEqual(overlay,{...base,relations:{...r,symbols:r.symbols.concat(news),links:{...r.links,accidentalHead:links.concat(added)}}})
	if(added.length)assert.throws(()=>project(overlay,trial))
	for(const [i,q] of trial.claims.entries()){
		assert.deepEqual(added[i],{symbol:news[i].id,head:q.head,staff:q.staff,source:'double-sharp',contact:'cross',hypothesis:true,proof:q})
		assert.deepEqual(news[i],{id:news[i].id,staff:q.staff,kind:'dublu-diez',source:'double-sharp',edges:q.edges,masses:[],
			strokes:[],hypothesis:true,sharedInk:!!q.contacts.length,proof:q})
		assert(!links.some(t=>t.head===q.head||t.symbol===news[i].id))
	}
	const trace={},before=evalPage(page,src,trace),owners=new Map(trace.heads)
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const marks=gt.nodes.filter(n=>n.cls.startsWith('accidental')),seen=new Set()
	function check(q){
		assert.equal(q.paths.length,4)
		assert.equal(new Set(q.edges).size,4)
		const pts=q.paths.flat()
		assert(pts.every(([x,y])=>im.v[y*im.width+x]))
		const inside=(n,[x,y])=>maskAt(n,Math.round(x),Math.round(y))
		const hits=marks.filter(n=>pts.some(p=>inside(n,p)))
		assert.equal(hits.length,1,page+'/'+q.head)
		const [n]=hits,h=gt.byId.get(owners.get(q.head))
		assert.equal(n.cls,'accidentalDoubleSharp')
		assert(h?.cls.startsWith('notehead')&&h.out.includes(n.id)&&n.in.includes(h.id))
		return {id:n.id,pts,full:pts.every(p=>inside(n,p))}
	}
	for(const q of trial.claims){
		const {id,pts,full}=check(q)
		assert(!seen.has(id))
		seen.add(id)
		totals.added++
		totals.contacts[q.contacts.length]=(totals.contacts[q.contacts.length]||0)+1
		totals[full?'full':'partial']++
		const key=([x,y])=>y*im.width+x
		const vertices=[q.root,...q.tips].flatMap(i=>g.nodes[i].pixels.map(key))
		for(const path of q.paths){
			const keep=new Set([...vertices,...q.paths.filter(t=>t!==path).flatMap(t=>t.map(key))])
			const interior=path.map(key).filter(k=>!keep.has(k))
			assert(interior.length)
			const cut={...im,v:im.v.slice()}
			for(const k of interior)cut.v[k]=0
			assert([...keep].every(k=>cut.v[k]))
			assert(!review(base,cut).claims.some(t=>t.head===q.head))
			totals.cuts++
		}
	}
	const reference=marks.filter(t=>t.cls==='accidentalDoubleSharp'&&t.in.some(i=>gt.byId.get(i).cls.startsWith('notehead')))
	totals.reference+=reference.length
	assert.deepEqual(seen,new Set(reference.map(t=>t.id)),page)
	const hidden={...r,symbols:[],links:{...r.links,accidentalHead:[]}}
	assert.deepEqual(review({...base,relations:hidden},im),trial)
	for(const m of models){
		const run=a=>resolve(a,m.allowUnlinked,m.reviewFill)
		assert.deepEqual(run(overlay),run(base))
		totals.solverChecks++
	}
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	assert.deepEqual(evalPage(page,dest,{}),before)
	totals.pages++
}
assert.equal(totals.reference,totals.added)
assert.equal(totals.pages,pages.length)
assert.equal(totals.solverChecks,pages.length*models.length)
console.log(totals)
