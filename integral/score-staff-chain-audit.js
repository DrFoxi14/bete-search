'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {duration}=require('./score-duration-reference')
const {review,project}=require('./score-staff-chain')
const root='data/int-results/',src=root+'integral-dot-displacement',dest=root+'integral-staff-chain'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const stats={pages:0,chains:0,cuts:0,prior:0,correct:0,wrong:0,unknown:0,found:0,errors:0,omitted:0,links:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const trial=previous.staffChain
	assert.deepEqual(review(input,im),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const base=read(src+'/'+page),prior=JSON.stringify(base.relations)
	const graph=project(base,trial)
	const overlay=require('./score-staff-chain-ink').render(graph,trial,im),r=overlay.relations,g=overlay.res.graph
	assert.equal(JSON.stringify(base.relations),prior)
	assert.equal(graph.res.graph,base.res.graph)
	assert.equal(JSON.stringify(require('./score-review-graph').withStaffChain(input,previous,im))===JSON.stringify(overlay),true)
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const lines=gt.nodes.filter(t=>t.cls==='legerLine')
	stats.pages++
	for(const useInkPaths of [false,true]){
		const first={ledgerIds:[]},trace={ledgerIds:[]}
		const before=evalPage(page,src,first,{useInkPaths}),after=evalPage(page,dest,trace,{useInkPaths})
		const ref=new Map(trace.heads)
		for(const k of ['heads','stems','stemIds','beams'])assert.deepEqual(trace[k],first[k])
		for(const k of ['heads','stems','beams','bars','flags','dots','headStem','stemBeam'])assert.deepEqual(after[k],before[k])
		for(const i of first.ledgerIds)assert(trace.ledgerIds.includes(i))
		assert.deepEqual(after.ledgers.fp,before.ledgers.fp)
		const onStaff=(n,id)=>after.clefTruth.some(t=>t.staff===id&&t.strict&&n.out.includes(t.gt))
		const extra=new Set()
		for(const [i,h] of r.heads.entries()){
			const old=base.relations.heads[i],n=gt.byId.get(ref.get(h.id))
			if(h.staff!==old.staff){
				assert(n&&onStaff(n,h.staff)&&!onStaff(n,old.staff))
				assert.equal(h.pos,null)
			}
			if(useInkPaths||!n||!/^notehead(Full|Half|Whole)$/.test(n.cls))continue
			if(onStaff(n,old.staff))stats.prior++
			if(onStaff(n,h.staff))stats.correct++
			else if(after.clefTruth.some(t=>t.strict&&n.out.includes(t.gt)))stats.wrong++
			else stats.unknown++
		}
		for(const q of trial.claims){
			const stem=new Map(trace.stems).get(q.stem),s=r.stems.find(s=>s.id===q.stem)
			const common=s.beams.flatMap(i=>new Map(trace.beams).get(i)||[])
			const notes=q.heads.map(i=>gt.byId.get(ref.get(i)))
			assert.equal(s.staff,q.staff)
			assert.equal(q.duration,null)
			assert.equal(q.readings.length,1)
			assert(common.some(i=>notes.every(n=>n.out.includes(i))))
			for(const n of notes){
				assert(onStaff(n,q.staff))
				assert.equal(q.readings[0].ticks,String(duration(gt,n.id,Number(q.unit))))
				if(!n.out.includes(stem)){
					assert(!n.out.some(i=>gt.byId.get(i).cls==='stem'))
					if(!useInkPaths)stats.omitted++
				}
			}
			for(const line of q.lines){
				const ids=new Set()
				for(const arm of line.arms){
					const pts=g.edges[arm.edge].points
					const hits=lines.filter(n=>pts.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y))))
					assert.equal(hits.length,1)
					ids.add(hits[0].id)
					const u=r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===arm.id)
					assert.deepEqual(u.ledgerHeads,line.heads)
				}
				assert.equal(ids.size,1)
				const [id]=ids
				const edge=g.edges.find(e=>e.between?.join()===line.arms.map(a=>a.edge).join())
				assert(edge&&edge.points.length>1)
				for(const [i,[x,y]] of edge.points.entries()){
					assert(im.v[y*im.width+x]&&maskAt(gt.byId.get(id),x,y))
					if(i){
						const [u,v]=edge.points[i-1]
						assert.equal(Math.max(Math.abs(x-u),Math.abs(y-v)),1)
					}
				}
				if(!first.ledgerIds.includes(id))extra.add(id)
				for(const i of line.heads){
					assert(gt.byId.get(ref.get(i)).out.includes(id))
					if(!useInkPaths)stats.links++
				}
			}
			if(useInkPaths)continue
			stats.chains++
			for(const routes of q.routes)for(const path of routes){
				for(const [i,k] of path.entries()){
					assert(im.v[k])
					if(!i)continue
					const l=path[i-1],w=im.width
					assert.equal(Math.max(Math.abs(k%w-l%w),Math.abs(Math.floor(k/w)-Math.floor(l/w))),1)
				}
			}
			for(const i of q.evidence){
				const pts=g.edges[i].points,[x,y]=pts[Math.floor(pts.length/2)].map(Math.round)
				const k=y*im.width+x,ink=im.v[k]
				assert(ink)
				im.v[k]=0
				assert(!review(input,im).claims.some(t=>t.stem===q.stem))
				im.v[k]=ink
				stats.cuts++
			}
		}
		assert.deepEqual(new Set(trace.ledgerIds.filter(i=>!first.ledgerIds.includes(i))),extra)
		if(!useInkPaths){
			stats.found+=after.ledgers.found
			stats.errors+=after.ledgers.fp.length
		}
	}
}
console.log(stats)
assert.deepEqual(stats,{pages:15,chains:1,cuts:9,prior:2414,correct:2415,wrong:30,unknown:0,found:441,errors:201,omitted:1,links:3})
