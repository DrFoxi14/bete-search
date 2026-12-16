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
	assert.equal(added.length,changes.filter(t=>!t.pair||t.head===t.pair[0]).length)
	const g=next.res.graph
	const edges=new Map(g.edges.map(e=>[e.id,e]))
	for(const sign of added){
		const turn=process.argv.includes('--rest-turn')
		assert(sign.hypothesis&&sign.kind===(turn?'pauză-pătrime':'pauză-optime'))
		assert.equal(sign.duration,null)
		const c=r.ownershipConflicts[sign.conflict],p=c.proof
		assert.equal(c.staff,sign.staff)
		assert.equal(p.kind,turn?'rest-turn':'return-hook')
		assert.deepEqual(sign.edges,turn?[...p.up,...p.down]:[p.arm,...p.joint,...p.shaft])
		assert.deepEqual(sign.masses,[p.mass])
		const staff=next.e.clefTruth.find(a=>a.staff===sign.staff)
		assert(staff?.strict)
		const h=prior.heads.find(a=>a.id===c.head)
		const samples=sign.edges.map(i=>edges.get(i).points)
		const candidates=nodes.filter(t=>t.cls.startsWith('rest')&&inside(t,[h.x,h.y])&&samples.every(a=>a.some(pt=>inside(t,pt))))
		assert.equal(candidates.length,1)
		const [mark]=candidates
		assert.equal(mark.cls,turn?'restQuarter':'rest8th')
		assert(mark.out.includes(staff.gt))
		assert(!rests.some(t=>t.reference===mark.id))
		const records=(sign.conflicts||[sign.conflict]).map(i=>r.ownershipConflicts[i])
		assert.deepEqual(records.map(t=>t.head),c.pair||[c.head])
		for(const a of records){
			assert.equal(a.staff,sign.staff)
			assert.deepEqual(a.proof,p)
			assert(old.e.heads.fp.some(t=>t.id===a.head&&t.gt===mark.id))
		}
		const stems=records.flatMap(a=>a.stems)
		assert.equal(stems.length,turn?2:1)
		for(const stem of stems)assert(old.e.stems.fp.some(t=>t.id===stem&&t.gt===mark.id))
		assert(samples[0].every(pt=>inside(mark,pt)))
		const pts=samples.flat(),hits=pts.filter(pt=>inside(mark,pt)).length
		if(turn)assert.equal(hits,pts.length)
		const pixels=g.masses[p.mass].runs.flatMap(([y,a,b])=>Array.from({length:b-a+1},(_,i)=>[a+i,y]))
		const covered=pixels.filter(pt=>inside(mark,pt)).length
		assert(covered>0)
		rests.push({symbol:sign.id,reference:mark.id,staff:staff.gt,head:c.head,...(turn?{stems,...(c.pair?{pair:c.pair}:{})}:{stem:c.stems[0]}),hits,total:pts.length,covered,pixels:pixels.length})
	}
	return {...details,rests}
}
module.exports={verify}
