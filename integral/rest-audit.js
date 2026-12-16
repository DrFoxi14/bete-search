'use strict'
const assert=require('assert/strict')
const ownership=require('./ownership-audit')
function inside(n,[x,y]){
	const u=Math.round(x)-n.left,v=Math.round(y)-n.top
	return u>=0&&u<n.w&&v>=0&&v<n.h&&n.mask[u+v*n.w]
}
function verify(old,next,changes,nodes){
	const r=next.relations,prior=old.relations,n=prior.symbols.length
	const added=r.symbols.slice(n),rests=[]
	const details=ownership.verify(old,{...next,relations:{...r,symbols:r.symbols.slice(0,n)}},changes)
	for(const k of ['accidentalEvidence','keyFragments'])assert.deepEqual(r[k],prior[k])
	assert.deepEqual(r.links.accidentalHead,prior.links.accidentalHead)
	assert.equal(added.length,changes.length)
	const g=next.res.graph
	const edges=new Map(g.edges.map(e=>[e.id,e]))
	for(const sign of added){
		assert(sign.hypothesis&&sign.kind==='pauză-optime')
		assert.equal(sign.duration,null)
		const c=r.ownershipConflicts[sign.conflict],p=c.proof
		assert.equal(c.staff,sign.staff)
		assert.equal(p.kind,'return-hook')
		assert.deepEqual(sign.edges,[p.arm,...p.joint,...p.shaft])
		assert.deepEqual(sign.masses,[p.mass])
		const staff=next.e.clefTruth.find(a=>a.staff===sign.staff)
		assert(staff?.strict)
		const h=prior.heads.find(a=>a.id===c.head)
		const samples=sign.edges.map(i=>edges.get(i).points)
		const candidates=nodes.filter(t=>t.cls.startsWith('rest')&&inside(t,[h.x,h.y])&&samples.every(a=>a.some(pt=>inside(t,pt))))
		assert.equal(candidates.length,1)
		const [mark]=candidates
		assert.equal(mark.cls,'rest8th')
		assert(mark.out.includes(staff.gt))
		assert(!rests.some(t=>t.reference===mark.id))
		assert(old.e.heads.fp.some(t=>t.id===c.head&&t.gt===mark.id))
		assert(old.e.stems.fp.some(t=>t.id===c.stems[0]&&t.gt===mark.id))
		assert(samples[0].every(pt=>inside(mark,pt)))
		const pts=samples.flat(),hits=pts.filter(pt=>inside(mark,pt)).length
		const pixels=g.masses[p.mass].runs.flatMap(([y,a,b])=>Array.from({length:b-a+1},(_,i)=>[a+i,y]))
		const covered=pixels.filter(pt=>inside(mark,pt)).length
		assert(covered>0)
		rests.push({symbol:sign.id,reference:mark.id,staff:staff.gt,head:c.head,stem:c.stems[0],hits,total:pts.length,covered,pixels:pixels.length})
	}
	return {...details,rests}
}
module.exports={verify}
