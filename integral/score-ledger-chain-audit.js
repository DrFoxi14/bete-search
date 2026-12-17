'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {review,project}=require('./score-ledger-chain')
const root='data/int-results/',src=root+'integral-ledger-arm',dest=root+'integral-ledger-chain'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const stats={pages:0,links:0,cuts:0,chains:0,found:0,gain:0,errors:0,unlinked:0,complete:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const trial=previous.ledgerChain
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
		assert.equal(after.ledgers.tp-before.ledgers.tp,trial.claims.flatMap(q=>q.lines).length)
		assert.equal(after.ledgers.idsr-before.ledgers.idsr,trial.claims.flatMap(q=>q.lines).length)
		const ref=new Map(trace.heads)
		const onStaff=(staff,n)=>after.clefTruth.some(t=>t.staff===staff&&t.strict&&n.out.includes(t.gt))
		const extra=[]
		for(const q of trial.claims){
			for(const t of q.lines){
				const hits=labels(t.edges.flatMap(i=>g.edges[i].points))
				assert.equal(hits.length,1)
				assert(trace.ledgerIds.includes(hits[0]))
				assert(!prior.ledgerIds.includes(hits[0]))
				extra.push(hits[0])
				const line=r.unexplained.find(u=>u.kind==='trăsătură'&&u.id===t.id)
				assert.deepEqual(line.ledgerHeads,t.heads)
				for(const head of t.heads){
					const note=q.notes.find(h=>h.head===head)
					assert(note.unassigned&&note.position===null&&note.lines.includes(t.id))
					const n=gt.byId.get(ref.get(head))
					assert(n&&onStaff(q.staff,n)&&n.out.includes(hits[0]))
					if(!useInkPaths)stats.links++
				}
			}
			if(useInkPaths)continue
			stats.chains++
			for(const i of q.evidence){
				const pts=g.edges[i].points
				const [x,y]=pts[Math.floor(pts.length/2)].map(Math.round)
				const k=y*im.width+x,ink=im.v[k]
				assert(ink)
				im.v[k]=0
				assert(!review(input,im,previous).claims.some(t=>t.stem===q.stem))
				im.v[k]=ink
				stats.cuts++
			}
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
assert.deepEqual(stats,{pages:15,links:3,cuts:12,chains:1,found:439,gain:2,errors:201,unlinked:84,complete:242})
