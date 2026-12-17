'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {review,project}=require('./score-ledger-arm')
const root='data/int-results/',src=root+'integral-ledger-core',dest=root+'integral-ledger-arm'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const stats={pages:0,links:0,cuts:0,partial:0,found:0,gain:0,errors:0,unlinked:0,complete:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const trial=previous.ledgerArm
	assert.deepEqual(review(input,im,previous),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const base=read(src+'/'+page)
	const overlay=project(base,trial),r=overlay.relations,g=overlay.res.graph
	assert.equal(g,base.res.graph)
	assert.equal(r.unexplained.length,base.relations.unexplained.length)
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const lines=gt.nodes.filter(t=>t.cls==='legerLine')
	const labels=pts=>lines.filter(n=>pts.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))).map(n=>n.id)
	const ledgers=r.unexplained.filter(t=>t.class==='linie-suplimentară').map(t=>({heads:t.ledgerHeads||[],hits:labels(t.edges.flatMap(i=>g.edges[i].points))}))
	stats.pages++
	for(const useInkPaths of [false,true]){
		const prior={ledgerIds:[]},trace={ledgerIds:[]}
		const before=evalPage(page,src,prior,{useInkPaths}),after=evalPage(page,dest,trace,{useInkPaths})
		for(const id of prior.ledgerIds)assert(trace.ledgerIds.includes(id))
		for(const k of ['heads','stems','beams'])assert.deepEqual(trace[k],prior[k])
		for(const k of ['headStem','stemBeam','bars','flags','dots'])assert.deepEqual(after[k],before[k])
		assert.deepEqual(after.ledgers.fp,before.ledgers.fp)
		assert.equal(after.ledgers.tp-before.ledgers.tp,trial.claims.length)
		assert.equal(after.ledgers.idsr-before.ledgers.idsr,trial.claims.length)
		const ref=new Map(trace.heads)
		const onStaff=(staff,n)=>after.clefTruth.some(t=>t.staff===staff&&t.strict&&n.out.includes(t.gt))
		const extra=[]
		for(const q of trial.claims){
			assert(q.unassigned&&q.position===null)
			const n=gt.byId.get(ref.get(q.head))
			assert(n&&/^notehead/.test(n.cls))
			assert(q.staffChoices.some(id=>onStaff(id,n)))
			assert(onStaff(q.staff,n))
			const edge=g.edges[q.arms[0].edge]
			const hits=labels(edge.points)
			assert.equal(hits.length,1)
			assert(n.out.includes(hits[0]))
			if(!trace.ledgerIds.includes(hits[0])){
				if(!useInkPaths)stats.partial++
			}else if(!prior.ledgerIds.includes(hits[0]))extra.push(hits[0])
			if(useInkPaths)continue
			stats.links++
			const [x,y]=edge.points[Math.floor(edge.points.length/2)].map(Math.round)
			const k=y*im.width+x,ink=im.v[k]
			assert(ink)
			im.v[k]=0
			assert(!review(input,im,previous).claims.some(t=>t.head===q.head))
			im.v[k]=ink
			stats.cuts++
		}
		assert.deepEqual(trace.ledgerIds.filter(id=>!prior.ledgerIds.includes(id)).sort(),extra.sort())
		if(useInkPaths)continue
		stats.found+=after.ledgers.found
		stats.gain+=after.ledgers.found-before.ledgers.found
		stats.errors+=after.ledgers.fp.length
		for(const h of r.heads){
			const n=gt.byId.get(ref.get(h.id))
			if(!n||!/^notehead(Full|Half|Whole)$/.test(n.cls)||!onStaff(h.staff,n))continue
			const ids=n.out.filter(i=>gt.byId.get(i).cls==='legerLine')
			if(!ids.length)continue
			const linked=ledgers.filter(t=>t.heads.includes(h.id))
			if(!linked.length){stats.unlinked++;continue}
			const refs=new Set(linked.flatMap(t=>t.hits))
			if(linked.every(t=>t.hits.length===1)&&ids.length===refs.size&&ids.every(id=>refs.has(id)))stats.complete++
		}
	}
}
console.log(stats)
assert.deepEqual(stats,{pages:15,links:8,cuts:8,partial:4,found:437,gain:4,errors:201,unlinked:86,complete:240})
