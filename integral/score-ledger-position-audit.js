'use strict'
// Separate object detection, assignment and completeness. The evaluator's
// detected ledger ID set is global and cannot certify a per-head link.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const src='data/int-results/integral-pen-row-contact'
const stats={heads:0,missing:0,staff:0,correctStaff:0,allDetected:0,noPosition:0,noLinks:0,
	allLinked:0,missingLink:0,ambiguous:0,exactInventory:0,extraFragments:0}
const sizes={}
for(const page of pages){
	const input=JSON.parse(fs.readFileSync(src+'/'+page+'.json')),r=input.relations
	const trace={ledgerIds:[]},ev=evalPage(page,src,trace)
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const detected=new Set(trace.ledgerIds),heads=new Map(trace.heads.map(([h,id])=>[id,r.heads.find(t=>t.id===h)]))
	const all=gt.nodes.filter(n=>n.cls==='legerLine')
	const fragments=r.unexplained.filter(t=>t.class==='linie-suplimentară').map(t=>{
		const pts=(t.edges||[]).flatMap(i=>input.res.graph.edges[i].points)
		const hits=all.filter(n=>pts.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y))))
		return {heads:t.ledgerHeads||[],hits:hits.map(n=>n.id)}
	})
	for(const n of gt.nodes.filter(n=>/^notehead(Full|Half|Whole)$/.test(n.cls))){
		const ids=n.out.filter(i=>gt.byId.get(i).cls==='legerLine')
		if(!ids.length)continue
		stats.heads++
		sizes[ids.length]=(sizes[ids.length]||0)+1
		const h=heads.get(n.id)
		if(!h){stats.missing++;continue}
		if(!ev.clefTruth.some(s=>s.staff===h.staff&&s.strict&&n.out.includes(s.gt))){stats.staff++;continue}
		stats.correctStaff++
		if(!Number.isFinite(h.pos))stats.noPosition++
		if(ids.every(i=>detected.has(i)))stats.allDetected++
		const links=fragments.filter(t=>t.heads.includes(h.id))
		if(!links.length){stats.noLinks++;continue}
		if(links.some(t=>t.hits.length!==1)){stats.ambiguous++;continue}
		const hits=new Set(links.map(t=>t.hits[0]))
		if(!ids.every(i=>hits.has(i))){stats.missingLink++;continue}
		stats.allLinked++
		if(hits.size===ids.length)stats.exactInventory++
		if(links.length>hits.size)stats.extraFragments++
	}
}
assert.equal(stats.heads,stats.missing+stats.staff+stats.correctStaff)
assert.equal(stats.correctStaff,stats.noLinks+stats.ambiguous+stats.missingLink+stats.allLinked)
console.log(stats,sizes)
assert.deepEqual(stats,{heads:487,missing:29,staff:30,correctStaff:428,allDetected:217,noPosition:120,noLinks:142,
	allLinked:181,missingLink:54,ambiguous:51,exactInventory:181,extraFragments:65})
