'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const counts={groups:0,before:0,after:0},report=[]
function inside(n,[x,y]){
	const u=Math.round(x)-n.left,v=Math.round(y)-n.top
	return u>=0&&u<n.w&&v>=0&&v<n.h&&n.mask[u+v*n.w]
}
for(const page of pages){
	const [old,next]=['row-return','row-bridge'].map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input,r:input.relations}
	})
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const targets=nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.some(i=>byId.get(i).cls==='beam'))
	const groups=connected(byId,targets.map(n=>({head:n.id})))
	const changes=next.r.signals.filter(a=>a.kind==='grindă-ambiguă'&&a.proof?.carrier!==undefined&&a.added)
	const n=changes.length
	if(!n)assert.deepEqual(next.input,old.input)
	for(const g of groups){
		const a=status(g,old.r,old),b=status(g,next.r,next)
		counts.groups++
		if(a.complete){
			counts.before++
			assert(b.complete)
		}
		if(b.complete)counts.after++
		for(const k of ['heads','stems','beams','hs','sb'])for(const t of a[k])assert(b[k].includes(t))
	}
	const x=old.e,y=next.e
	for(const k of ['heads','stems','beams']){
		const mapped=new Map(next.trace[k])
		for(const [id,value] of old.trace[k])assert.deepEqual(mapped.get(id),value)
		assert.deepEqual(y[k].fp,x[k].fp)
	}
	for(const k of Object.keys(x))if(!['heads','stems','beams','headStem','stemBeam','ledgers','cond'].includes(k))
		assert.deepEqual(y[k],x[k])
	assert.deepEqual({...next.input,relations:old.r},old.input)
	for(const k of ['staves','barlines','keyFragments','symbols','accidentalEvidence','ownershipConflicts'])assert.deepEqual(next.r[k],old.r[k])
	assert.deepEqual(next.r.links.accidentalHead,old.r.links.accidentalHead)
	for(const k of ['headStem','stemBeam']){
		assert.equal(y[k].wrong,x[k].wrong)
		assert.equal(y[k].unverifiable,x[k].unverifiable)
		for(const pair of x[k].foundIds)assert(y[k].foundIds.includes(pair))
	}
	const added=changes.flatMap(a=>a.added).length
	assert.equal(y.heads.tpMain,x.heads.tpMain+added)
	assert.equal(y.stems.found,x.stems.found+added)
	assert.equal(y.beams.found,x.beams.found+n)
	assert.equal(y.headStem.recalled,x.headStem.recalled+added)
	assert.equal(y.stemBeam.recalled,x.stemBeam.recalled+changes.flatMap(a=>a.stems).length)
	assert(y.stemBeam.beamCount.wrong<=x.stemBeam.beamCount.wrong)
	const ledgers=changes.filter(a=>a.prior.ledger).length
	assert.deepEqual(y.ledgers.fp,x.ledgers.fp)
	for(const k of ['found','tp','idsr'])assert.equal(y.ledgers[k],x.ledgers[k]+ledgers)
	for(const a of changes){
		const c=a.proof
		const [beam]=new Map(next.trace.beams).get(a.beamId)
		const g=groups.find(g=>g.beams.includes(beam))
		assert(g&&status(g,next.r,next).complete&&!status(g,old.r,old).complete)
		const pts=[c.carrier,c.extension].flatMap(i=>next.input.res.lines.find(v=>v.id===i).points)
		assert(pts.every(p=>inside(byId.get(beam),p)))
		const staff=y.clefTruth.find(t=>t.staff===c.staff)
		assert(staff?.strict)
		const heads=[]
		for(const t of a.added){
			const h=next.r.heads.find(v=>v.id===t.head)
			const ref=byId.get(new Map(next.trace.heads).get(t.head))
			assert(g.heads.includes(ref.id)&&ref.out.includes(staff.gt)&&inside(ref,[h.x,h.y]))
			assert.equal(h.hollow,undefined)
			assert.equal(h.duration,null)
			heads.push(ref.id)
			if(t.contact==='detached')assert(next.r.signals.some(v=>v.kind==='cap-detașat'&&v.heads.includes(h.id)))
			if(t.contact==='fork'&&a.prior.ledger){
				const [l]=ref.out.map(i=>byId.get(i)).filter(v=>v.cls==='legerLine')
				const points=next.input.res.lines.find(v=>v.id===c.witness).points
				assert(l&&points.some(p=>inside(l,p)))
				assert.deepEqual(old.r.unexplained.find(v=>v.kind===a.prior.ledger.kind&&v.id===a.prior.ledger.id),a.prior.ledger)
			}
		}
		for(const h of a.prior.heads){
			assert.deepEqual(h,old.r.heads.find(t=>t.id===h.id))
			assert.equal(next.r.heads.find(t=>t.id===h.id).duration,null)
		}
		report.push({page,heads,beam,samples:pts.length,group:g})
	}
}
fs.writeFileSync(root+'row-bridge.json',JSON.stringify({counts,report},null,2))
console.log(counts)
