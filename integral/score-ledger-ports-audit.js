'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {review,project}=require('./score-ledger-ports')
const root='data/int-results/',src=root+'integral-pen-row-contact',dest=root+'integral-ledger-ports'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const stats={pages:0,claims:0,heads:0,joins:0,assigned:0,added:0,priorMismatch:0,choiceMiss:0,oneArm:0,found:0,errors:0,gain:0}
const merges={groups:0,deferred:0,fragments:0,priorMismatch:0,originalDuplicates:0,fixedOriginal:0}
const inventory={unlinked:0,complete:0,duplicate:0,after:0}
for(const page of pages){
	const input=read(src+'/'+page),r=input.relations,g=input.res.graph
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const trial=read(root+'score-pen-row-contact/'+page+'.review').ledgerPorts
	assert.deepEqual(review(input,im),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const overlay=project(input,trial)
	assert.equal(overlay.relations.unexplained.length,r.unexplained.length)
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	const prior={ledgerIds:[]},trace={ledgerIds:[]}
	const before=evalPage(page,src,prior),after=evalPage(page,dest,trace)
	for(const id of prior.ledgerIds)assert(trace.ledgerIds.includes(id))
	for(const k of ['heads','stems','beams'])assert.deepEqual(trace[k],prior[k])
	for(const k of ['headStem','stemBeam','bars','flags','dots'])assert.deepEqual(after[k],before[k])
	assert.deepEqual(after.ledgers.fp,before.ledgers.fp)
	stats.pages++
	stats.gain+=after.ledgers.found-before.ledgers.found
	stats.found+=after.ledgers.found
	stats.errors+=after.ledgers.fp.length
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const lines=gt.nodes.filter(t=>t.cls==='legerLine')
	const ref=new Map(trace.heads)
	const onStaff=(staff,n)=>after.clefTruth.some(t=>t.staff===staff&&t.strict&&n.out.includes(t.gt))
	const hits=i=>lines.filter(n=>g.edges[i].points.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))).map(n=>n.id)
	const ledgers=new Map(overlay.relations.unexplained.filter(t=>t.class==='linie-suplimentară').map(t=>
		[t.id,{t,hits:[...new Set(t.edges.flatMap(hits))]}]))
	const added=new Set()
	merges.deferred+=trial.deferred.length
	for(const unit of trial.merged){
		const n=gt.byId.get(ref.get(unit.head))
		assert(n)
		const h=r.heads.find(h=>h.id===unit.head)
		if(!onStaff(h.staff,n))merges.priorMismatch++
		const rows=unit.ids.map(i=>ledgers.get(i).hits)
		assert(rows.every(a=>a.length===1&&a[0]===rows[0][0]))
		assert(n.out.includes(rows[0][0]))
		merges.groups++
		merges.fragments+=unit.ids.length
	}
	for(const group of trial.groups){
		stats.heads++
		assert(group.unassigned&&group.position===null)
		const n=gt.byId.get(ref.get(group.head))
		assert(n&&/^notehead/.test(n.cls))
		if(!group.staffChoices.some(id=>onStaff(id,n)))stats.choiceMiss++
		const units=group.units.flat()
		assert.equal(new Set(units).size,units.length)
		assert.deepEqual(units.sort((a,b)=>a-b),[...ledgers.values()].filter(o=>o.t.ledgerHeads?.includes(group.head)).map(o=>o.t.id).sort((a,b)=>a-b))
		for(const i of group.indices){
			const q=trial.claims[i]
			assert.equal(q.head,group.head)
			stats.claims++
			if(!onStaff(q.staff,n))stats.priorMismatch++
			const labels=new Set(q.ids.flatMap(id=>ledgers.get(id).hits))
			assert.equal(labels.size,1)
			const id=[...labels][0]
			assert(n.out.includes(id))
			if(!q.prior.length){
				stats.added++
				added.add(id)
			}else if(q.prior.length>1){
				stats.joins++
				assert(q.ids.every(j=>ledgers.get(j).hits.includes(id)))
			}else stats.assigned++
			if(q.arms){
				if(!q.arms.every(t=>hits(t.edge).includes(id)))stats.oneArm++
				for(const route of q.routes){
					assert(route.length&&route.every(k=>im.v[k]))
					for(let j=1;j<route.length;j++){
						const a=route[j-1],b=route[j]
						assert(Math.abs(a%im.width-b%im.width)<=1)
						assert(Math.abs(Math.floor(a/im.width)-Math.floor(b/im.width))<=1)
					}
				}
				assert.equal(q.routes[0].at(-1),q.routes[1].at(-1))
			}
		}
	}
	for(const id of trace.ledgerIds)if(!prior.ledgerIds.includes(id))assert(added.has(id))
	for(const h of r.heads){
		const n=gt.byId.get(ref.get(h.id))
		if(!n||!/^notehead(Full|Half|Whole)$/.test(n.cls)||!onStaff(h.staff,n))continue
		const ids=n.out.filter(i=>gt.byId.get(i).cls==='legerLine')
		if(!ids.length)continue
		const old=r.unexplained.filter(t=>t.class==='linie-suplimentară'&&t.ledgerHeads?.includes(h.id)).map(t=>ledgers.get(t.id).hits)
		const wasDuplicate=old.length>ids.length&&old.every(a=>a.length===1&&ids.includes(a[0]))&&ids.every(i=>old.some(a=>a[0]===i))
		if(wasDuplicate)merges.originalDuplicates++
		const links=[...ledgers.values()].filter(o=>o.t.ledgerHeads?.includes(h.id))
		if(!links.length){inventory.unlinked++;continue}
		if(links.some(o=>o.hits.length!==1))continue
		const matched=new Set(links.map(o=>o.hits[0]))
		if(ids.length!==matched.size||!ids.every(i=>matched.has(i)))continue
		inventory.complete++
		if(links.length>matched.size)inventory.duplicate++
		const group=trial.groups.find(t=>t.head===h.id)
		if((group?.units.length??links.length)>matched.size)inventory.after++
		else if(wasDuplicate)merges.fixedOriginal++
	}
}
console.log(stats,inventory,merges)
assert.deepEqual(stats,{pages:15,claims:53,heads:67,joins:10,assigned:27,added:16,priorMismatch:2,choiceMiss:0,oneArm:2,found:402,errors:201,gain:15})
assert.deepEqual(inventory,{unlinked:124,complete:203,duplicate:73,after:55})
assert.deepEqual(merges,{groups:26,deferred:4,fragments:70,priorMismatch:0,originalDuplicates:65,fixedOriginal:15})
