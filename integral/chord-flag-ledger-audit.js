'use strict'
const assert=require('assert/strict')
function verify({signal,c,restored,g,ref,byId,shaft,after,mapped,inside}){
	const p=c.proof,ledger=restored.unexplained.pop(),conflict=restored.signals[p.slot]
	assert(ledger.id===signal.ledger&&ledger.id===conflict.ledger&&ledger.class==='linie-suplimentară')
	assert.deepEqual(ledger.ledgerHeads,signal.heads)
	assert.deepEqual(ledger.edges,p.ledger)
	assert.equal(conflict.kind,'cap-sau-steag')
	assert.equal(conflict.flag.kind,'steag-ambiguu')
	assert.deepEqual(conflict.flag.stems,[c.stem])
	assert.equal(mapped.get(p.peer),shaft)
	const shared=byId.get(after.get(conflict.flag.heads[0]))
	assert(shared.out.includes(shaft)&&shared.id!==ref.id)
	const ledgers=ref.out.map(i=>byId.get(i)).filter(q=>q.cls==='legerLine')
	assert.equal(ledgers.length,1)
	const [line]=ledgers
	const onLine=([x,y])=>{
		const u=Math.round(x)-line.left,v=Math.round(y)-line.top
		return u>=0&&v>=0&&u<line.w&&v<line.h&&line.mask[u+v*line.w]
	}
	assert.deepEqual(p.edges.filter(i=>p.ledger.includes(i)),[p.bridge])
	const counts={head:0,ledger:0,both:0}
	for(const i of new Set([...p.edges,...p.ledger])){
		const e=g.edges.find(t=>t.id===i),points=e.points.slice()
		for(const v of p.tips)if(e.a===v||e.b===v){
			assert.equal(g.nodes[v].pixels.length,1)
			points[e.a===v?0:points.length-1]=g.nodes[v].pixels[0]
		}
		if(p.ledger.includes(i))assert(points.every(onLine))
		if(p.edges.includes(i))assert(points.some(inside))
		if(i!==p.bridge&&p.edges.includes(i))assert(points.every(inside))
		for(const pt of points){
			assert(inside(pt)||onLine(pt))
			counts[inside(pt)&&onLine(pt)?'both':inside(pt)?'head':'ledger']++
		}
	}
	assert(counts.head&&counts.ledger&&counts.both)
	restored.signals[p.slot]=conflict.flag
	return {ledger:line.id,counts}
}
function totals(x,y,n){
	const ledgers=structuredClone(x.ledgers)
	for(const k of ['idsr','tp','found'])ledgers[k]+=n
	ledgers.missOwner['neexplicat-neetichetat']-=n
	assert.deepEqual(y.ledgers,ledgers)
	const flags=structuredClone(x.flags)
	flags.hyp-=n
	flags.fp-=n
	flags.fpSrc.legerLine-=n
	assert.deepEqual(y.flags,flags)
	const cond=structuredClone(x.cond)
	for(const k of ['tp','idsr'])cond.heads[k]+=n
	for(const k of ['found','idsr','tp'])cond.ledgers[k]+=n
	cond.headStem.recalled+=n
	cond.fnWhy.neexplicat-=n
	cond.flagsOnOk-=n
	assert.deepEqual(y.cond,cond)
}
module.exports={verify,totals}
