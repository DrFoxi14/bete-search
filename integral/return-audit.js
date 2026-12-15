'use strict'
const assert=require('assert/strict')
function verify(old,next,changes,byId){
	const x=old.e,y=next.e,r=next.relations
	for(const k of Object.keys(x))if(!['heads','stems','headStem','stemBeam','cond'].includes(k))
		assert.deepEqual(y[k],x[k])
	const heads=new Map(next.trace.heads),stems=new Map(next.trace.stems)
	for(const [id,gt] of old.trace.heads)assert.equal(heads.get(id),gt)
	for(const [id,gt] of old.trace.stems)assert.equal(stems.get(id),gt)
	assert.deepEqual(next.trace.beams,old.trace.beams)
	assert.equal(heads.size,old.trace.heads.length+changes.length)
	assert.equal(stems.size,old.trace.stems.length+changes.length)
	const links=[...x.headStem.foundIds],found=[...old.trace.stemIds],fillConf=structuredClone(x.heads.fillConf)
	const support=[]
	for(const c of changes){
		const h=byId.get(heads.get(c.head)),s=byId.get(stems.get(c.stem))
		assert.equal(h.cls,'noteheadHalf')
		assert.equal(s.cls,'stem')
		assert(h.out.includes(s.id))
		assert(x.heads.fn.some(t=>t.id===h.id))
		assert(!found.includes(s.id))
		found.push(s.id)
		links.push(h.id+':'+s.id)
		const fill=fillConf[h.cls]??={}
		fill['plin|gol']=(fill['plin|gol']||0)+1
		const head=r.heads.find(t=>t.id===c.head)
		assert.equal(head.duration,null)
		assert.equal(head.hollow,undefined)
		assert.deepEqual(head.alternatives,[{fill:'unresolved'}])
		const inside=(n,[x,y])=>{
			const u=Math.round(x)-n.left,v=Math.round(y)-n.top
			return u>=0&&u<n.w&&v>=0&&v<n.h&&n.mask[u+v*n.w]
		}
		assert(inside(h,[head.x,head.y]))
		const pts=id=>next.res.lines.find(l=>l.id===id).points
		assert(pts(c.witness).every(p=>inside(h,p)))
		support.push({head:h.id,stem:s.id,headSamples:pts(c.witness).length,stemSamples:pts(c.line).length,
			insideStem:pts(c.line).filter(p=>inside(s,p)).length})
	}
	assert.deepEqual([...next.trace.stemIds].sort(),found.sort())
	const n=changes.length
	assert.deepEqual(y.heads,{...x.heads,idsr:x.heads.idsr+n,tpMain:x.heads.tpMain+n,fillConf,
		fn:x.heads.fn.filter(t=>!support.some(a=>a.head===t.id))})
	assert.deepEqual(y.stems,{...x.stems,idsr:x.stems.idsr+n,tp:x.stems.tp+n,found:x.stems.found+n})
	assert.deepEqual({...y.headStem,foundIds:[...y.headStem.foundIds].sort()},{...x.headStem,foundIds:links.sort(),
		bothFound:x.headStem.bothFound+n,recalled:x.headStem.recalled+n,idsr:x.headStem.idsr+n,ok:x.headStem.ok+n})
	const counts=x.stemBeam.beamCount
	assert.deepEqual(y.stemBeam,{...x.stemBeam,beamCount:{...counts,n:counts.n+n,exact:counts.exact+n}})
	for(const k of ['staves','beams','beamGroups','barlines','symbols','ownershipConflicts'])assert.deepEqual(r[k],old.relations[k])
	for(const k of ['heads','stems'])assert.deepEqual(r[k].slice(0,old.relations[k].length),old.relations[k])
	return {support}
}
module.exports={verify}
