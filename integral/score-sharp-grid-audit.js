'use strict'
// Evaluation only. Match the sign without looking at the proposed owner.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const profile=process.argv.includes('--profile')
const {review}=profile?require('./score-grid-profile'):require('./score-sharp-grid')
const project=profile?(base,trial)=>require('./score-cell-profile').project(base,trial,'grid-profile'):require('./score-sharp-grid').project
const replay=require('./score-review-graph')[profile?'withGridProfile':'withSharpGrid']
const {resolve,models}=require('./score-system')
const {parse,maskAt}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {pixels}=require('./gap-mass')
const root='data/int-results/',src=root+(profile?'integral-sharp-grid':'integral-split-cells'),dest=root+(profile?'integral-grid-profile':'integral-sharp-grid')
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const totals={pages:0,claims:0,confirmed:0,full:0,partial:0,solverChecks:0,carrierGrids:0,isolatedCycles:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),ink=im.v.slice()
	const base=read(src+'/'+page),prior=JSON.stringify(base),trial=profile?previous.gridProfile:previous.sharpGrid
	assert.deepEqual(review(base,im),trial,page)
	assert(trial.conditional&&!trial.reconstructed)
	const overlay=project(base,trial),r=overlay.relations
	const incidence=require('./sharp-incidence')
	totals.carrierGrids+=incidence.inspect(overlay).length
	totals.isolatedCycles+=incidence.cycles(overlay.res.graph).length
	assert.equal(JSON.stringify(base)===prior,true,page+'/mutation')
	assert.equal(JSON.stringify(replay(input,previous,im))===JSON.stringify(overlay),true,page+'/projection')
	assert.deepEqual(im.v,ink,page+'/ink')
	const links=base.relations.links.accidentalHead,symbols=base.relations.symbols
	const added=r.links.accidentalHead.slice(links.length)
	const newLinks=trial.claims.filter(q=>!links.some(t=>t.head===q.head))
	const newSigns=trial.claims.filter(q=>q.symbol===undefined)
	assert.equal(added.length,newLinks.length,page+'/link count')
	assert.equal(r.symbols.length,symbols.length+newSigns.length,page+'/symbol count')
	// Existing symbols may only refine their type and attach grid evidence.
	const preserved=r.symbols.slice(0,symbols.length).map((s,i)=>{
		const old=symbols[i],q=trial.claims.find(t=>t.symbol===old.id)
		if(!q)return s
		assert.equal(s.id,old.id)
		assert(s.kind===old.kind||s.kind==='diez')
		const expected={...old,kind:s.kind}
		if(s.gridProof!==old.gridProof)expected.gridProof=q
		if(s.hypothesis!==old.hypothesis)expected.hypothesis=true
		assert.deepEqual(s,expected,page+'/existing symbol')
		return old
	})
	const restored={...overlay,relations:{...r,symbols:preserved,
		links:{...r.links,accidentalHead:r.links.accidentalHead.slice(0,links.length)}}}
	assert.equal(JSON.stringify(restored)===prior,true,page+'/prior')
	const trace={},before=evalPage(page,src,trace)
	const owners=new Map(trace.heads),g=base.res.graph
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const marks=gt.nodes.filter(n=>n.cls.startsWith('accidental'))
	const samples=s=>s.edges.flatMap(i=>g.edges[i].points).concat((s.masses||[]).flatMap(i=>pixels(g.masses[i])))
	const inside=(n,[x,y])=>maskAt(n,Math.round(x),Math.round(y))
	const heads=new Set(),ids=new Set(),seen=new Set()
	for(const t of links){
		if(trial.claims.some(q=>q.head===t.head&&q.symbol===t.symbol))continue
		const pts=samples(symbols.find(s=>s.id===t.symbol))
		for(const n of marks)if(pts.some(p=>inside(n,p)))seen.add(n.id+'/'+owners.get(t.head))
	}
	for(const q of trial.claims){
		totals.claims++
		const key=page+'/'+q.head
		assert(!heads.has(q.head),key+'/duplicate head')
		heads.add(q.head)
		const oldLink=links.find(t=>t.head===q.head)
		const link=oldLink||added.find(t=>t.head===q.head)
		assert(link&&(oldLink||link.hypothesis)&&!ids.has(link.symbol),key+'/link')
		if(q.symbol===undefined)assert(!oldLink&&!symbols.some(s=>s.id===link.symbol))
		else{
			assert.equal(link.symbol,q.symbol)
			assert(symbols.some(s=>s.id===q.symbol))
			assert(!links.some(t=>t.symbol===q.symbol&&t.head!==q.head))
		}
		ids.add(link.symbol)
		const sign=r.symbols.find(s=>s.id===link.symbol)
		assert(sign&&sign.kind===q.kind&&sign.staff===q.staff,key+'/symbol')
		if(q.symbol===undefined)assert(sign.hypothesis&&sign.kind==='diez')
		assert(r.heads.some(h=>h.id===q.head&&h.staff===q.staff),key+'/staff')
		if(q.symbol===undefined||q.edges)assert.deepEqual(sign.edges,q.edges,key+'/edges')
		if(q.symbol===undefined||q.masses)assert.deepEqual(sign.masses||[],q.masses||[],key+'/masses')
		const pts=samples(sign)
		const hits=marks.filter(n=>pts.some(p=>inside(n,p)))
		assert.equal(hits.length,1,key+'/mask')
		const [n]=hits,h=gt.byId.get(owners.get(q.head))
		if(q.kind==='becar-sau-diez')assert(['accidentalNatural','accidentalSharp'].includes(n.cls),key+'/unresolved')
		else assert.equal(n.cls,{diez:'accidentalSharp',becar:'accidentalNatural'}[q.kind],key+'/type')
		assert(h?.cls.startsWith('notehead')&&h.out.includes(n.id)&&n.in.includes(h.id),key+'/owner')
		assert(!seen.has(n.id+'/'+h.id),key+'/duplicate relation')
		seen.add(n.id+'/'+h.id)
		const covered=pts.filter(p=>inside(n,p)).length
		totals[covered===pts.length?'full':'partial']++
		totals.confirmed++
		console.log(page,n.id,h.id,covered,pts.length)
	}
	for(const m of models){
		const run=a=>resolve(a,m.allowUnlinked,m.reviewFill)
		assert.deepEqual(run(overlay),run(base),page+'/solver'+m.suffix)
		totals.solverChecks++
	}
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	assert.deepEqual(evalPage(page,dest,{}),before,page+'/visual')
	totals.pages++
}
assert.equal(totals.pages,pages.length)
assert.equal(totals.solverChecks,pages.length*models.length)
assert.equal(totals.confirmed,totals.claims)
console.log(totals)
