'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {review,project}=require('./score-ledger-core')
const ports=require('./score-ledger-ports')
const root='data/int-results/',src=root+'integral-ledger-ports',dest=root+'integral-ledger-core'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const stats={pages:0,attached:0,detached:0,staffMismatch:0,oneSide:0,found:0,gain:0,errors:0,unlinked:0,complete:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const trial=previous.ledgerCore
	assert.deepEqual(review(input,im,previous.ledgerPorts),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const base=ports.project(input,previous.ledgerPorts)
	const overlay=project(base,trial),r=overlay.relations,g=overlay.res.graph
	assert.equal(g.edges.length,input.res.graph.edges.length+trial.claims.length)
	assert.equal(r.unexplained.length,base.relations.unexplained.length+trial.claims.length)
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
		const ref=new Map(trace.heads)
		const onStaff=(staff,n)=>after.clefTruth.some(t=>t.staff===staff&&t.strict&&n.out.includes(t.gt))
		const extra=[]
		for(const q of trial.claims){
			assert(q.unassigned&&q.position===null)
			const n=gt.byId.get(ref.get(q.head))
			assert(n&&/^notehead/.test(n.cls))
			assert(q.staffChoices.some(id=>onStaff(id,n)))
			const hits=labels(q.pixels)
			assert.equal(hits.length,1)
			assert(n.out.includes(hits[0]))
			extra.push(hits[0])
			assert(q.pixels.length>1)
			for(const [i,[x,y]] of q.pixels.entries()){
				assert(x>=0&&y>=0&&x<im.width&&y<im.height&&im.v[y*im.width+x])
				if(!i)continue
				const [u,v]=q.pixels[i-1]
				assert.equal(Math.max(Math.abs(x-u),Math.abs(y-v)),1)
			}
			if(useInkPaths)continue
			if(!onStaff(q.staff,n))stats.staffMismatch++
			if(!q.edges.every(i=>labels(g.edges[i].points).includes(hits[0])))stats.oneSide++
			if(q.root===undefined)stats.detached++
			else stats.attached++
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
assert.deepEqual(stats,{pages:15,attached:9,detached:22,staffMismatch:1,oneSide:2,found:433,gain:31,errors:201,unlinked:94,complete:232})
