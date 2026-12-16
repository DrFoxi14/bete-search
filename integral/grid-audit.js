'use strict'
const assert=require('assert/strict')
const ownership=require('./ownership-audit')
function inside(n,[x,y]){
	const u=Math.round(x)-n.left,v=Math.round(y)-n.top
	return u>=0&&u<n.w&&v>=0&&v<n.h&&n.mask[u+v*n.w]
}
function verify(old,next,changes,nodes){
	const r=next.relations,n=old.relations.symbols.length
	const added=r.symbols.slice(n),grids=[]
	const details=ownership.verify(old,{...next,relations:{...r,symbols:r.symbols.slice(0,n)}},changes)
	assert.deepEqual(r.accidentalEvidence,old.relations.accidentalEvidence)
	const prior=old.relations
	assert.deepEqual(r.keyFragments.slice(0,prior.keyFragments.length),prior.keyFragments)
	assert.deepEqual(r.links.accidentalHead.slice(0,prior.links.accidentalHead.length),prior.links.accidentalHead)
	assert.equal(added.length,changes.filter(t=>t.stems[0]===t.owners[0]).length)
	const ids=[]
	for(const sign of added){
		assert(sign.hypothesis&&sign.kind==='diez')
		const records=sign.conflicts.map(i=>r.ownershipConflicts[i])
		assert(records.length&&records.every(t=>t.staff===sign.staff))
		const [first]=records
		assert.deepEqual(records.flatMap(t=>t.stems),first.owners)
		assert.deepEqual(sign.edges,first.proof.rim)
		assert.equal(sign.edges.length,4)
		const es=sign.edges.map(i=>next.res.graph.edges.find(e=>e.id===i))
		const pts=es.flatMap(e=>e.points)
		const marks=nodes.filter(t=>t.cls==='accidentalSharp'&&pts.length&&pts.every(p=>inside(t,p)))
		assert.equal(marks.length,1)
		const [mark]=marks
		assert(!ids.includes(mark.id))
		for(const t of prior.symbols)assert(!t.edges?.some(i=>next.res.graph.edges.find(e=>e.id===i).points.some(p=>inside(mark,p))))
		ids.push(mark.id)
		for(const t of records){
			assert.deepEqual(t.proof,first.proof)
			assert(old.e.heads.fp.some(a=>a.id===t.head&&a.gt===mark.id))
			assert(old.e.stems.fp.some(a=>a.id===t.stems[0]&&a.gt===mark.id))
		}
		grids.push({symbol:sign.id,reference:mark.id,samples:pts.length,heads:records.map(t=>t.head)})
	}
	const links=[],keys=[],byId=new Map(nodes.map(t=>[t.id,t]))
	const local=i=>grids.find(t=>t.symbol===i)?.reference
	for(const t of r.links.accidentalHead.slice(prior.links.accidentalHead.length)){
		const id=local(t.symbol),head=new Map(next.trace.heads).get(t.head)
		assert(t.hypothesis&&byId.get(id).in.includes(head)&&byId.get(head).out.includes(id))
		assert(!prior.links.accidentalHead.some(a=>a.head===t.head))
		links.push({id,head})
	}
	for(const f of r.keyFragments.slice(prior.keyFragments.length)){
		assert(f.hypothesis&&f.key===null&&f.complete===null)
		const staff=next.e.clefTruth.find(t=>t.staff===f.staff)
		assert(staff?.strict)
		const members=f.members.map(t=>local(t.symbol))
		assert(members.every(i=>i!==undefined&&!links.some(a=>a.id===i)))
		const matches=nodes.filter(t=>t.cls==='keySignature'&&t.out.includes(staff.gt)&&members.every(i=>t.out.includes(i)&&byId.get(i).in.includes(t.id)))
		assert.equal(matches.length,1)
		const [key]=matches
		const truth=key.out.map(i=>byId.get(i)).filter(t=>t.cls.startsWith('accidental')).sort((a,b)=>a.left-b.left)
		assert.deepEqual(truth.slice(0,members.length).map(t=>t.id),members)
		keys.push({key:key.id,members,total:truth.length})
	}
	return {...details,grids,links,keys}
}
module.exports={verify}
