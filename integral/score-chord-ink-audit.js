'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {review,project}=require('./score-chord-ink')
const {resolve,models}=require('./score-system')
const {parse,maskAt}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {pixels}=require('./gap-mass')
const root='data/int-results/',src=root+'integral-double-sharp',dest=root+'integral-chord-ink'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const totals={pages:0,linked:0,abstain:0,restored:0,added:0,full:0,partial:0,solverChecks:0,byKind:{},via:{},search:{base:0,extra:0,fullRim:0,other:0,byKind:{}}}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),ink=im.v.slice()
	const base=read(src+'/'+page),prior=JSON.stringify(base),trial=previous.chordInk
	const {relations:r,res:{graph:g}}=base
	assert.deepEqual(review(base,previous.paperCircuits,im),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const overlay=project(base,trial)
	assert.equal(JSON.stringify(base)===prior,true)
	assert.equal(JSON.stringify(require('./score-review-graph').withChordInk(input,previous,im))===JSON.stringify(overlay),true)
	assert.deepEqual(im.v,ink)
	const links=r.links.accidentalHead,added=overlay.relations.links.accidentalHead.slice(links.length)
	const news=overlay.relations.symbols.slice(r.symbols.length)
	assert.equal(news.length,trial.claims.length)
	assert.equal(added.length,news.length)
	assert.deepEqual(overlay,{...base,relations:{...r,symbols:r.symbols.concat(news),links:{...r.links,accidentalHead:links.concat(added)}}})
	if(added.length)assert.throws(()=>project(overlay,trial))
	for(const [i,q] of trial.claims.entries()){
		assert.deepEqual(added[i],{symbol:news[i].id,head:q.head,staff:q.staff,source:'chord-ink',contact:'loop',hypothesis:true,proof:q})
		assert.deepEqual(news[i],{id:news[i].id,staff:q.staff,kind:q.kind,source:'chord-ink',edges:q.edges,masses:q.masses,
			strokes:[],hypothesis:true,sharedInk:true,proof:q})
		assert(!links.some(t=>t.head===q.head||t.symbol===news[i].id))
	}
	const trace={},before=evalPage(page,src,trace),owners=new Map(trace.heads)
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const marks=gt.nodes.filter(n=>n.cls.startsWith('accidental')),seen=new Set()
	const {decode,rim}=require('./ink-paper-circuits')
	const result=require('./chord-ink-search').search(base,previous.paperCircuits,im.width,im)
	const rings=previous.paperCircuits.map(t=>rim(decode(t.loops.find(l=>l.outer),im.width),im.width))
	const matches=(n,i)=>rings[i].every(k=>maskAt(n,k%im.width,Math.floor(k/im.width)))
	const supports=(n,q)=>n.in.includes(owners.get(q.head))&&gt.byId.get(owners.get(q.head)).out.includes(n.id)
	const stats=totals.search
	stats.base+=result.base.length
	stats.extra+=result.extra.length
	for(const q of result.extra){
		const ok=marks.some(n=>supports(n,q)&&q.faces.every(i=>matches(n,i)))
		stats[ok?'fullRim':'other']++
	}
	for(const n of marks)for(const id of n.in){
		if(!gt.byId.get(id).cls.startsWith('notehead')||!gt.byId.get(id).out.includes(n.id))continue
		const c=stats.byKind[n.cls]??={center:0,joint:0,ink:0,miss:0}
		if(result.base.some(q=>owners.get(q.head)===id&&matches(n,q.face))){c.center++;continue}
		const extra=result.extra.filter(q=>owners.get(q.head)===id&&q.faces.every(i=>matches(n,i)))
		c[extra.some(t=>t.via==='joint')?'joint':extra.length?'ink':'miss']++
	}
	function check(q){
		const pts=q.edges.flatMap(i=>g.edges[i].points).concat(q.masses.flatMap(i=>pixels(g.masses[i])))
		const inside=(n,[x,y])=>maskAt(n,Math.round(x),Math.round(y))
		const hits=marks.filter(n=>pts.some(p=>inside(n,p)))
		assert.equal(hits.length,1,page+'/'+q.head)
		const [n]=hits,h=gt.byId.get(owners.get(q.head))
		assert.equal(n.cls,{diez:'accidentalSharp',becar:'accidentalNatural',bemol:'accidentalFlat'}[q.kind])
		assert(h?.cls.startsWith('notehead')&&h.out.includes(n.id)&&n.in.includes(h.id))
		return {id:n.id,pts,full:pts.every(p=>inside(n,p))}
	}
	for(const q of trial.claims){
		const {id,pts,full}=check(q)
		assert(!seen.has(id))
		seen.add(id)
		totals.added++
		totals.via[q.via]=(totals.via[q.via]||0)+1
		totals.byKind[q.kind]=(totals.byKind[q.kind]||0)+1
		totals[full?'full':'partial']++
		const cut={...im,v:im.v.slice()}
		for(const [x,y] of pts)cut.v[Math.round(y)*im.width+Math.round(x)]=0
		assert(!review(base,previous.paperCircuits,cut).claims.some(t=>t.head===q.head))
	}
	// Remove all previously linked signs and their links simultaneously.
	const hidden={...r,symbols:r.symbols.filter(s=>!links.some(t=>t.symbol===s.id)),links:{...r.links,accidentalHead:[]}}
	const blind=review({...base,relations:hidden},previous.paperCircuits,im)
	totals.linked+=links.length
	const recovered=new Set()
	for(const q of blind.claims){
		check(q)
		if(links.some(t=>t.head===q.head))recovered.add(q.head)
	}
	totals.restored+=recovered.size
	totals.abstain+=links.length-recovered.size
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
console.log(JSON.stringify(totals))
