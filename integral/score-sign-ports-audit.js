'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const paired=process.argv.includes('--paired-tails')
const {review,project,evidence}=paired?require('./score-paired-tails'):require('./score-sign-ports')
const field=paired?'pairedTails':'signPorts'
const graph=require('./score-review-graph')
const reconstruct=paired?graph.withPairedTails:graph.withSignPorts
const {resolve,models}=require('./score-system')
const {parse,maskAt}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {pixels}=require('./gap-mass')
const root='data/int-results/',src=root+(paired?'integral-chord-ink':'integral-grid-profile'),dest=root+(paired?'integral-paired-tails':'integral-sign-ports')
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const totals={pages:0,linked:0,abstain:0,known:0,added:0,full:0,partial:0,solverChecks:0,byKind:{}}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),ink=im.v.slice()
	const base=read(src+'/'+page),prior=JSON.stringify(base),trial=previous[field]
	const {relations:r,res:{graph:g}}=base
	assert.deepEqual(review(base,im),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const overlay=project(base,trial)
	assert.equal(JSON.stringify(base)===prior,true)
	assert.equal(JSON.stringify(reconstruct(input,previous,im))===JSON.stringify(overlay),true)
	assert.deepEqual(im.v,ink)
	const symbols=r.symbols.map(s=>{
		const q=trial.claims.find(t=>t.symbol===s.id)
		if(!q)return s
		assert.equal(s.kind,'becar-sau-diez')
		return {...s,kind:q.kind,hypothesis:true,[field]:q}
	})
	assert.deepEqual(overlay,{...base,relations:{...r,symbols}})
	if(trial.claims.length)assert.throws(()=>project(overlay,trial))
	// Hide every linked type simultaneously. No annotation or symbol type
	// is available to the topology pass, but upstream segmentation is kept.
	const linked=new Set(r.links.accidentalHead.map(t=>t.symbol))
	const blind={...r,symbols:r.symbols.map(s=>linked.has(s.id)?{...s,kind:'becar-sau-diez'}:s)}
	const tests=review({...base,relations:blind},im).claims
	assert.deepEqual(tests,evidence(base,im))
	assert.deepEqual(tests.filter(q=>r.symbols.some(s=>s.id===q.symbol&&s.kind==='becar-sau-diez')),trial.claims)
	const trace={},before=evalPage(page,src,trace),owners=new Map(trace.heads)
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const marks=gt.nodes.filter(n=>n.cls.startsWith('accidental')),seen=new Set()
	totals.linked+=linked.size
	totals.abstain+=linked.size-tests.length
	for(const q of tests){
		const sign=r.symbols.find(t=>t.id===q.symbol)
		const pts=sign.edges.flatMap(i=>g.edges[i].points).concat((sign.masses||[]).flatMap(i=>pixels(g.masses[i])))
		const inside=(n,[x,y])=>maskAt(n,Math.round(x),Math.round(y))
		const hits=marks.filter(n=>pts.some(p=>inside(n,p)))
		assert.equal(hits.length,1)
		const [n]=hits,h=gt.byId.get(owners.get(q.head))
		assert(!seen.has(n.id))
		seen.add(n.id)
		assert.equal(n.cls,{becar:'accidentalNatural',diez:'accidentalSharp'}[q.kind])
		assert(h?.cls.startsWith('notehead')&&h.out.includes(n.id)&&n.in.includes(h.id))
		if(sign.kind!=='becar-sau-diez'){
			assert.equal(sign.kind,q.kind)
			totals.known++
			continue
		}
		totals.added++
		totals.byKind[q.kind]=(totals.byKind[q.kind]||0)+1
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
assert.equal(totals.linked,totals.known+totals.added+totals.abstain)
assert.equal(totals.pages,pages.length)
assert.equal(totals.solverChecks,pages.length*models.length)
console.log(totals)
