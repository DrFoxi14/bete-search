'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {review,project}=require('./score-opposed-tails')
const {resolve,models}=require('./score-system')
const {parse,maskAt}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const root='data/int-results/',src=root+'integral-paper-owner',dest=root+'integral-opposed-tails'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const {pixels}=require('./gap-mass')
const totals={pages:0,claims:0,cuts:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=read(src+'/'+page),prior=JSON.stringify(base.relations),trial=previous.opposedTails
	assert.deepEqual(review(base,im),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const overlay=project(base,trial),r=overlay.relations
	assert.equal(JSON.stringify(base.relations)===prior,true)
	assert.equal(JSON.stringify(require('./score-review-graph').withOpposedTails(input,previous,im))===JSON.stringify(overlay),true)
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	totals.pages++
	if(!trial.claims.length)continue
	const trace={}
	const before=evalPage(page,src,trace),after=evalPage(page,dest,{})
	assert.deepEqual(after,before)
	for(const m of models){
		const run=a=>resolve(a,m.allowUnlinked,m.reviewFill)
		assert.deepEqual(run(overlay),run(base))
	}
	const g=base.res.graph,gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const marks=gt.nodes.filter(n=>n.cls.startsWith('accidental')),seen=new Set()
	assert.deepEqual(r.links,base.relations.links)
	for(const q of trial.claims){
		totals.claims++
		const link=r.links.accidentalHead.find(t=>t.head===q.head)
		const sign=r.symbols.find(t=>t.id===link.symbol)
		assert.equal(link.symbol,q.symbol)
		const old=base.relations.symbols.find(t=>t.id===q.symbol)
		assert.equal(old.kind,'becar-sau-diez')
		assert.deepEqual(sign,{...old,kind:'becar',hypothesis:true,opposedTails:q})
		const pts=[...sign.edges.flatMap(i=>g.edges[i].points),...(sign.masses||[]).flatMap(i=>pixels(g.masses[i]))]
		const hits=marks.filter(n=>pts.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y))))
		assert.equal(hits.length,1)
		const [n]=hits
		assert.equal(n.cls,'accidentalNatural')
		assert(!seen.has(n.id))
		seen.add(n.id)
		const h=gt.byId.get(new Map(trace.heads).get(q.head))
		assert(h.out.includes(n.id)&&n.in.includes(h.id))
		console.log(page,n.id,h.id,pts.filter(([x,y])=>maskAt(n,Math.round(x),Math.round(y))).length,pts.length)
		const copy={...im,v:im.v.slice()}
		const keys=pts.map(([x,y])=>Math.round(x)+im.width*Math.round(y))
		for(const k of new Set(keys)){
			assert(copy.v[k])
			copy.v[k]=0
			assert(!review(base,copy).claims.some(t=>t.head===q.head))
			copy.v[k]=im.v[k]
			totals.cuts++
		}
	}
}
assert.equal(totals.claims,2)
console.log(totals)
