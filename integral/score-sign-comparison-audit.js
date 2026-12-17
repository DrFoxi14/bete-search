'use strict'
// Evaluation only. Inspect exactly the same observations on successes and misses.
// Count reference links, including multiple owners of a single reference mark.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {decode,rim}=require('./ink-paper-circuits')
const {search}=require('./paper-chord-search')
const root='data/int-results/',dir=root+'integral-island-signs'
const {reports,totals}=require('../data/int-results/page-accidentals-review.json')
const counts={},details=[]
let retained=0
for(const page of pages){
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const w=im.width
	const read=k=>JSON.parse(fs.readFileSync(root+k+'/'+page+'.json'))
	const {relations:r,res:{graph:g}}=read('integral-island-signs')
	const prior=read('integral-double-sharp'),old=prior.relations
	assert.deepEqual(r.links.accidentalHead.slice(0,old.links.accidentalHead.length),old.links.accidentalHead)
	const previous=read('integral-chord-ink').relations
	assert.deepEqual(previous.symbols.slice(0,old.symbols.length),old.symbols)
	assert.deepEqual(r.links.accidentalHead.slice(0,previous.links.accidentalHead.length),previous.links.accidentalHead)
	assert.deepEqual(r.symbols.slice(0,previous.symbols.length),previous.symbols.map(s=>{
		const next=r.symbols.find(t=>t.id===s.id)
		if(next.islandProof){
			assert.equal(s.kind,'semn-nedecis')
			assert.equal(next.islandProof.reuse,s.id)
			return {...s,kind:next.islandProof.kind,hypothesis:true,islandProof:next.islandProof}
		}
		if(next.signOrder){
			assert.equal(s.kind,'becar-sau-diez')
			return {...s,kind:next.signOrder.kind,hypothesis:true,signOrder:next.signOrder}
		}
		if(!next.pairedTails)return s
		assert.equal(s.kind,'becar-sau-diez')
		return {...s,kind:'becar',hypothesis:true,pairedTails:next.pairedTails}
	}))
	retained+=old.links.accidentalHead.length
	const {paperCircuits}=JSON.parse(fs.readFileSync(root+'score-pen-row-contact/'+page+'.review.json'))
	const {queries}=search(r,paperCircuits,w)
	const {extra}=require('./chord-ink-search').search(prior,paperCircuits,w,im)
	const rims=paperCircuits.map(({loops})=>rim(decode(loops.find(t=>t.outer),w),w))
	const trace={}
	evalPage(page,dir,trace)
	const owners=new Map(trace.heads)
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const {records,gaps}=reports.find(t=>t.page===page)
	const at=g.nodes.map(()=>[])
	for(const e of g.edges)for(const v of [e.a,e.b])at[v].push(e)
	const terminals=g.nodes.filter(t=>t.kind==='end')
	for(const n of nodes.filter(t=>t.cls.startsWith('accidental'))){
		const heads=n.in.map(i=>byId.get(i)).filter(h=>h.cls.startsWith('notehead')&&h.out.includes(n.id))
		if(!heads.length)continue
		const cells=paperCircuits.filter(({face})=>rims[face].every(k=>maskAt(n,k%w,Math.floor(k/w))))
		const tips=terminals.filter(t=>maskAt(n,Math.round(t.x),Math.round(t.y))).length
		for(const h of heads){
			const record=records.find(t=>t.hits.includes(n.id)&&t.owner===h.id)
			const gap=gaps.find(t=>t.key===n.id+'/'+h.id)
			assert(!!record!==!!gap)
			const state=record?.status||gap.code
			const group=counts[n.cls]??={}
			const row=group[state]??={total:0,closed:0,queried:0,fourEnds:0,stem:0}
			const queried=queries.some(q=>owners.get(q.head)===h.id&&cells.some(t=>t.face===q.face))
			const reached=cells.filter(t=>queries.some(q=>q.face===t.face&&owners.get(q.head)===h.id))
			const onBoundary=reached.map(({face})=>{
				const {edges,masses}=g.faces[face].boundary
				const sites=new Set([...edges.flatMap(i=>[g.edges[i].a,g.edges[i].b]),...masses.flatMap(i=>g.masses[i].nodes)])
				const free=new Set([...sites].flatMap(i=>at[i]).flatMap(e=>[e.a,e.b]).filter(i=>{
					const t=g.nodes[i]
					return t.kind==='end'&&maskAt(n,Math.round(t.x),Math.round(t.y))
				}))
				return free.size
			})
			const direct=Math.max(0,...onBoundary)
			const stem=r.heads.some(t=>owners.get(t.id)===h.id&&t.stems.some(i=>r.stems.some(s=>s.id===i&&s.heads.includes(t.id))))
			const more=extra.filter(q=>owners.get(q.head)===h.id&&q.faces.every(i=>cells.some(t=>t.face===i)))
			const via=queried?'center':more.some(q=>q.via==='joint')?'joint':more.length?'ink':cells.length?'unreached':'noRim'
			const added=r.links.accidentalHead.slice(old.links.accidentalHead.length).some(t=>t.symbol===record?.symbol&&t.head===record.head)
			const tally=row[added?'added':'other']??={}
			tally[via]=(tally[via]||0)+1
			row.total++
			row.closed+=Number(cells.length>0)
			row.queried+=Number(queried)
			row.fourEnds+=Number(tips>=4)
			row.stem+=Number(stem)
			details.push({page,mark:n.id,head:h.id,kind:n.cls,state,tips,cells:cells.length,queried,direct,stem,via,added})
		}
	}
}
assert.equal(details.filter(t=>t.added).length,totals.confirmed-retained)
assert.equal(details.length,totals.reference)
assert.equal(details.filter(t=>t.state==='typed').length,totals.typed)
assert.equal(details.filter(t=>['typed','untyped'].includes(t.state)).length,totals.confirmed)
console.log({retained,added:totals.confirmed-retained})
console.log(JSON.stringify(counts))
fs.writeFileSync(root+'sign-comparison.json',JSON.stringify({counts,details}))
