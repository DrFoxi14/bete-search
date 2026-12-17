'use strict'
// Count distinct (detected head, annotated ledger) pairs and account for
// fragments which cannot be assigned a unique reference independently.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(p+'.json'))
const results=[],conflicts=[]
for(const stage of ['arm','chain']){
	const src=root+'integral-ledger-'+stage
	const stats={stage,pages:0,expected:0,correct:0,wrong:0,missing:0,duplicates:0,unmatched:0,multiple:0,unknownHead:0,wrongStaff:0,unassigned:0}
	for(const page of pages){
		const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		const all=gt.nodes.filter(t=>t.cls==='legerLine')
		const trace={},ev=evalPage(page,src,trace),ref=new Map(trace.heads)
		const {res,relations:r}=read(src+'/'+page)
		const links=r.unexplained.filter(t=>t.class==='linie-suplimentară').map(t=>{
			const pts=t.edges.flatMap(i=>res.graph.edges[i].points)
			const hits=all.filter(n=>pts.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y))))
			return {fragment:t.id,owners:t.ledgerHeads||[],hits:hits.map(n=>n.id)}
		})
		stats.pages++
		stats.unassigned+=links.filter(t=>!t.owners.length).length
		for(const h of r.heads){
			const n=gt.byId.get(ref.get(h.id))
			const local=links.filter(t=>t.owners.includes(h.id))
			if(!n||!/^notehead(Full|Half|Whole)$/.test(n.cls)){stats.unknownHead+=local.length;continue}
			if(!ev.clefTruth.some(t=>t.staff===h.staff&&t.strict&&n.out.includes(t.gt))){stats.wrongStaff+=local.length;continue}
			const expected=n.out.filter(i=>gt.byId.get(i).cls==='legerLine')
			stats.expected+=expected.length
			const seen=new Set()
			for(const t of local){
				if(!t.hits.length){stats.unmatched++;continue}
				if(t.hits.length!==1){stats.multiple++;continue}
				const id=t.hits[0]
				if(seen.has(id)){stats.duplicates++;continue}
				seen.add(id)
				if(expected.includes(id))stats.correct++
				else{
					stats.wrong++
					if(stage==='chain')conflicts.push({page,head:h.id,stem:h.stems,position:h.pos,fragment:t.fragment,line:id,expected})
				}
			}
			stats.missing+=expected.filter(id=>!seen.has(id)).length
		}
	}
	assert.equal(stats.correct+stats.missing,stats.expected)
	results.push(stats)
}
console.table(results)
console.log(conflicts)
assert.deepEqual(results[1],{...results[0],stage:'chain',correct:440,missing:172})
assert.equal(results[0].correct,437)
assert.equal(results[1].wrong,4)
