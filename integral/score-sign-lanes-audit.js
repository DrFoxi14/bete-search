'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {review,project,candidates}=require('./score-sign-lanes')
const {resolve,models}=require('./score-system')
const {parse,maskAt}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {pixels}=require('./gap-mass')
const root='data/int-results/',src=root+'integral-sign-ports',dest=root+'integral-sign-lanes'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const totals={pages:0,linked:0,abstain:0,restored:0,adjacent:0,header:0,headerFull:0,added:0,full:0,partial:0,solverChecks:0,byKind:{}}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),ink=im.v.slice()
	const base=read(src+'/'+page),prior=JSON.stringify(base),trial=previous.signLanes
	const {relations:r,res:{graph:g}}=base
	assert.deepEqual(review(base,im),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const overlay=project(base,trial)
	assert.equal(JSON.stringify(base)===prior,true)
	assert.equal(JSON.stringify(require('./score-review-graph').withSignLanes(input,previous,im))===JSON.stringify(overlay),true)
	assert.deepEqual(im.v,ink)
	const symbols=r.symbols.map(t=>{
		const q=trial.claims.find(a=>a.symbol===t.id)
		if(!q||q.origin===q.staff)return t
		assert.equal(t.staff,q.origin)
		totals.adjacent++
		return {...t,staff:q.staff,hypothesis:true,signLane:q}
	})
	const links=r.links.accidentalHead,added=overlay.relations.links.accidentalHead.slice(links.length)
	assert.deepEqual(added,trial.claims.map(proof=>({symbol:proof.symbol,head:proof.head,staff:proof.staff,
		contact:'lane',source:'sign-lanes',hypothesis:true,proof})))
	assert.deepEqual(overlay,{...base,relations:{...r,symbols,links:{...r.links,accidentalHead:links.concat(added)}}})
	if(added.length)assert.throws(()=>project(overlay,trial))
	// Remove only the ownership edge. Keep symbol segmentation and type.
	for(const old of links){
		totals.linked++
		const without={...r,links:{...r.links,accidentalHead:links.filter(t=>t!==old)}}
		const tests=candidates({...base,relations:without},im).filter(t=>t.symbol===old.symbol||t.head===old.head)
		if(!tests.length){totals.abstain++;continue}
		assert.equal(tests.length,1)
		assert.equal(tests[0].head,old.head)
		assert.equal(tests[0].symbol,old.symbol)
		totals.restored++
	}
	const trace={},before=evalPage(page,src,trace),owners=new Map(trace.heads)
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const marks=gt.nodes.filter(n=>n.cls.startsWith('accidental')),seen=new Set()
	for(const q of trial.claims){
		const sign=r.symbols.find(t=>t.id===q.symbol)
		const pts=sign.edges.flatMap(i=>g.edges[i].points).concat((sign.masses||[]).flatMap(i=>pixels(g.masses[i])))
		const inside=(n,[x,y])=>maskAt(n,Math.round(x),Math.round(y))
		const hits=marks.filter(n=>pts.some(p=>inside(n,p)))
		assert.equal(hits.length,1)
		const [n]=hits,h=gt.byId.get(owners.get(q.head))
		assert(!seen.has(n.id))
		seen.add(n.id)
		if(sign.kind==='becar-sau-diez')assert(['accidentalNatural','accidentalSharp'].includes(n.cls))
		else assert.equal(n.cls,{becar:'accidentalNatural',diez:'accidentalSharp',bemol:'accidentalFlat'}[sign.kind])
		assert(h?.cls.startsWith('notehead')&&h.out.includes(n.id)&&n.in.includes(h.id))
		if(q.header){
			totals.header++
			if(pts.every(p=>inside(n,p)))totals.headerFull++
			assert.equal(q.prior,null)
			assert.equal(q.origin,q.staff)
			const noHeader={...base,relations:{...r,keyFragments:[]}}
			assert(!review(noHeader,im).claims.some(t=>t.symbol===q.symbol))
			for(const staff of q.header.staves){
				const cut={...im,v:im.v.slice()}
				for(const f of r.keyFragments.filter(f=>f.staff===staff))
					for(const m of f.members)for(const i of m.rim||[])for(const [x,y] of g.edges[i].points)
						cut.v[Math.round(y)*im.width+Math.round(x)]=0
				assert(!review(base,cut).claims.some(t=>t.symbol===q.symbol&&t.header?.staves.includes(staff)))
			}
		}
		totals.added++
		totals.byKind[sign.kind]=(totals.byKind[sign.kind]||0)+1
		totals[pts.every(p=>inside(n,p))?'full':'partial']++
		const cut={...im,v:im.v.slice()}
		for(const [x,y] of pts)cut.v[Math.round(y)*im.width+Math.round(x)]=0
		assert(!review(base,cut).claims.some(t=>t.symbol===q.symbol))
	}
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
assert.equal(totals.linked,totals.restored+totals.abstain)
assert.equal(totals.pages,pages.length)
assert.equal(totals.solverChecks,pages.length*models.length)
console.log(totals)
