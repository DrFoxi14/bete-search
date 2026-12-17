'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {review,project}=require('./score-ledger-order')
const root='data/int-results/',src=root+'integral-ledger-chain',dest=root+'integral-ledger-order'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const stats={pages:0,changes:0,deferred:0,cuts:0,found:0,errors:0,correct:0,wrong:0,missing:0,retained:0,unassigned:0,complete:0,unlinked:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const trial=previous.ledgerOrder
	assert.deepEqual(review(input,im,previous),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const base=read(src+'/'+page),prior=base.relations.unexplained.map(u=>u.ledgerHeads?.slice())
	const overlay=project(base,trial),r=overlay.relations,g=overlay.res.graph
	assert.equal(g,base.res.graph)
	assert.deepEqual(base.relations.unexplained.map(u=>u.ledgerHeads),prior)
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const lines=gt.nodes.filter(t=>t.cls==='legerLine')
	const links=r.unexplained.flatMap((u,i)=>{
		if(u.class!=='linie-suplimentară')return []
		const pts=u.edges.flatMap(j=>g.edges[j].points)
		const hits=lines.filter(n=>pts.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))).map(n=>n.id)
		return [{id:u.id,prior:prior[i]||[],owners:u.ledgerHeads||[],hits}]
	})
	stats.pages++
	stats.unassigned+=links.filter(t=>!t.owners.length).length
	for(const q of trial.claims){
		assert(q.unassigned)
		const u=r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===q.id)
		assert.deepEqual(u.ledgerAlternatives.map(t=>t.head),q.owners)
		assert(u.ledgerHeads.every(i=>q.owners.includes(i)))
		stats.changes++
		const cuts=u.edges.map(i=>{
			const pts=g.edges[i].points
			return pts[Math.floor(pts.length/2)].map(Math.round)
		})
		for(const id of q.dots||[]){
			const [y,x]=g.masses[id].runs[0]
			cuts.push([x,y])
		}
		for(const [x,y] of cuts){
			const k=y*im.width+x,ink=im.v[k]
			assert(ink)
			im.v[k]=0
			assert(!review(input,im,previous).claims.some(t=>t.id===q.id))
			im.v[k]=ink
			stats.cuts++
		}
	}
	for(const useInkPaths of [false,true]){
		const first={ledgerIds:[]},trace={ledgerIds:[]}
		const before=evalPage(page,src,first,{useInkPaths}),after=evalPage(page,dest,trace,{useInkPaths})
		assert.deepEqual(trace,first)
		for(const k of ['ledgers','headStem','stemBeam','bars','flags','dots'])assert.deepEqual(after[k],before[k])
		const ref=new Map(trace.heads)
		for(const q of trial.claims){
			const u=r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===q.id)
			for(const a of u.ledgerAlternatives){
				const n=gt.byId.get(ref.get(a.head))
				assert(n&&a.position===null&&a.unassigned)
				const hits=links.find(t=>t.id===q.id).hits
				assert(hits.length===1&&n.out.includes(hits[0]))
				assert(after.clefTruth.some(t=>a.staffChoices.includes(t.staff)&&t.strict&&n.out.includes(t.gt)))
				if(!useInkPaths&&!u.ledgerHeads.includes(a.head))stats.deferred++
			}
		}
		for(const h of r.heads){
			const n=gt.byId.get(ref.get(h.id))
			const onStaff=n&&after.clefTruth.some(t=>t.staff===h.staff&&t.strict&&n.out.includes(t.gt))
			const local=links.filter(t=>t.owners.includes(h.id))
			if(!onStaff||!/^notehead(Full|Half|Whole)$/.test(n.cls)){
				for(const t of links)assert.equal(t.owners.includes(h.id),t.prior.includes(h.id))
				continue
			}
			const ids=n.out.filter(i=>gt.byId.get(i).cls==='legerLine')
			const matched=new Set()
			for(const t of links){
				if(t.prior.includes(h.id)&&t.hits.some(i=>ids.includes(i)))assert(t.owners.includes(h.id))
				if(!t.owners.includes(h.id))continue
				if(!t.prior.includes(h.id))assert(t.hits.length===1&&ids.includes(t.hits[0]))
				if(t.hits.length===1)matched.add(t.hits[0])
			}
			if(useInkPaths)continue
			for(const id of matched){
				if(ids.includes(id)){
					stats.correct++
					if(links.some(t=>t.prior.includes(h.id)&&t.hits.length===1&&t.hits[0]===id))stats.retained++
				}else stats.wrong++
			}
			stats.missing+=ids.filter(id=>!matched.has(id)).length
			if(!ids.length)continue
			if(!local.length)stats.unlinked++
			if(local.every(t=>t.hits.length===1)&&matched.size===ids.length&&ids.every(id=>matched.has(id)))stats.complete++
		}
		if(useInkPaths)continue
		stats.found+=after.ledgers.found
		stats.errors+=after.ledgers.fp.length
	}
}
console.log(stats)
assert.deepEqual(stats,{pages:15,changes:8,deferred:1,cuts:18,found:439,errors:201,correct:440,wrong:0,missing:172,retained:440,unassigned:7,complete:242,unlinked:84})
