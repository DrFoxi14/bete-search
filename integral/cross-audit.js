'use strict'
const assert=require('assert/strict')
function overlap(a,b){
	let count=0
	for(let y=Math.max(a.top,b.top);y<Math.min(a.top+a.h,b.top+b.h);y++)
		for(let x=Math.max(a.left,b.left);x<Math.min(a.left+a.w,b.left+b.w);x++)
			if(a.mask[(y-a.top)*a.w+x-a.left]&&b.mask[(y-b.top)*b.w+x-b.left])count++
	return count
}
// Reference-only contact diagnostics. A missing overlap is not proof
// of missing ink, since adjacent masks can also denote a contact.
function review(groups,byId,base,next,changes){
	const old=base.res.lines,lines=next.res.lines
	assert.equal(lines.length>=old.length,true)
	assert.deepEqual(lines.slice(0,old.length),old)
	assert.deepEqual(next.res.graph,base.res.graph)
	for(const line of lines.slice(old.length)){
		const e=base.res.graph.edges.find(t=>t.id===line.edge)
		assert(e.lineIds.includes(line.source))
		assert.deepEqual(line.points,e.points)
	}
	for(const g of groups){
		const gaps=pairs=>pairs.filter(([a,b])=>!overlap(byId.get(a),byId.get(b)))
		g.disjoint={headStem:gaps(g.hs),stemBeam:gaps(g.sb)}
	}
	const r=next.relations
	for(const k of ['heads','stems','beams'])assert.equal(new Set(r[k].map(t=>t.id)).size,r[k].length)
	for(const c of changes.filter(t=>t.merged)){
		const retired=c.merged[1]
		assert(!r.links.beamStem.some(a=>a.beamId===retired))
		assert(!r.stems.some(s=>s.beams.includes(retired)))
	}
}
module.exports={review,overlap}
