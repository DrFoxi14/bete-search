'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {index}=require('./cross-index')
const {crossings,transfer}=require('./pen-ledgers')
const {compile}=require('./score-system')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const totals=[{},{}],changes=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=['pen-transfer','pen-ledgers'].map((name,i)=>{
		const dir='integral-'+name,e=evalPage(page,root+dir,{})
		const counts={ledgerGT:e.ledgers.gt,ledgers:e.ledgers.found,falseLedgers:e.ledgers.fp.length,
			flags:e.flags.found,falseFlags:e.flags.fp,flagStems:e.flags.stemOk,flagLevels:e.flags.levelOk}
		for(const [k,v] of Object.entries(counts))totals[i][k]=(totals[i][k]||0)+v
		return {data:read(dir+'/'+page),e}
	})
	const r=b.data.relations,old=a.data.relations
	assert.deepEqual(a.data.res,b.data.res)
	assert.deepEqual(old.staves,r.staves)
	// A deferred ledger moves pixels back to unexplained ink. Check the
	// direction of both changes and every other field of each missed head.
	const {fn:before,...oldHeads}=a.e.heads,{fn:after,...newHeads}=b.e.heads
	assert.deepEqual(oldHeads,newHeads)
	assert.equal(before.length,after.length)
	for(const [i,t] of before.entries()){
		const {own:{ledger:l=0,unexpl:u=0,...rest},...info}=t
		const {own:{ledger:m=0,unexpl:v=0,...next},...other}=after[i]
		assert.deepEqual(info,other)
		assert.deepEqual(rest,next)
		if(l!==m||u!==v){
			assert(m<=l&&u<=v)
			assert(r.unexplained.some(q=>q.enclosedLedger))
		}
	}
	for(const k of ['stems','beams','headStem','stemBeam','bars'])assert.deepEqual(a.e[k],b.e[k],k)
	const added=r.unexplained.filter(u=>u.ledgerCrossing)
	const removed=r.unexplained.filter(u=>u.enclosedLedger)
	if(!added.length&&!removed.length){
		assert.deepEqual(a.data,b.data)
		continue
	}
	assert.deepEqual(b.data.priorBrain,a.data.brain||a.data.priorBrain)
	assert(!b.data.brain)
	const ledgers=q=>q.unexplained.filter(u=>u.class==='linie-suplimentară'&&!u.ledgerCrossing&&!removed.some(t=>t.id===u.id))
	assert.deepEqual(ledgers(old),ledgers(r))
	for(const t of removed){
		assert(a.e.ledgers.fp.some(u=>u.id===t.id))
		const {enclosedLedger,...current}=t
		assert.deepEqual({...current,...enclosedLedger.prior},old.unexplained.find(q=>q.kind===t.kind&&q.id===t.id))
	}
	assert.deepEqual(a.e.ledgers.fp.filter(u=>!removed.some(t=>t.id===u.id)),b.e.ledgers.fp)
	assert.equal(b.e.ledgers.tp-a.e.ledgers.tp,added.length)
	assert.equal(b.e.ledgers.found-a.e.ledgers.found,added.length)
	for(const id of a.e.flags.foundIds)assert(b.e.flags.foundIds.includes(id))
	for(const k of ['stemOk','levelOk','found'])assert(b.e.flags[k]>=a.e.flags[k])
	assert(b.e.flags.fp<=a.e.flags.fp)
	const model=compile(b.data)
	const conflicts=r.signals.filter(t=>t.kind==='conflict-linie-suplimentară')
	for(const t of conflicts){
		for(const staff of t.staves)assert(model.open.some(o=>o.reason==='ledger-contact'&&o.staff===staff&&o.ref===t.stems[0]))
		for(const id of t.heads)assert.equal(r.heads.find(h=>h.id===id).duration,null)
		for(const signal of t.archive.signals)assert(old.signals.some(q=>JSON.stringify(q)===JSON.stringify(signal)))
	}
	const ctx=index(a.data),im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const m=read('pen-continuity/'+page)
	const ids=added.map(u=>u.id)
	// Removing the ink or the through-pair must invalidate the certificate.
	const blank={...im,v:im.v.slice()}
	for(const u of added)for(const e of ctx.g.edges.filter(e=>u.edges.includes(e.id))){
		for(const [x,y] of e.points)blank.v[Math.round(x)+Math.round(y)*im.width]=0
	}
	assert(!crossings(ctx,blank).some(p=>ids.includes(p.item)))
	const saved=ctx.g.nodes.map(n=>n.through)
	for(const u of added){
		const n=ctx.g.nodes[u.ledgerCrossing.joint]
		n.through=n.through.filter(pair=>!pair.some(i=>u.edges.includes(i)))
	}
	assert(!crossings(ctx,im).some(p=>ids.includes(p.item)))
	for(const [i,n] of ctx.g.nodes.entries())n.through=saved[i]
	for(const e of ctx.g.edges){
		e.points.reverse()
		;[e.a,e.b]=[e.b,e.a]
	}
	for(const l of a.data.res.lines)l.points.reverse()
	assert.deepEqual(transfer(ctx,im,m).map(p=>p.item),ids)
	const {defer,enclosed}=require('./pen-enclosed')
	const source=removed.flatMap(u=>u.edges.map(i=>ctx.g.edges.find(e=>e.id===i)))
	for(const e of source)e.lineIds.push(-1)
	assert(!enclosed(ctx).some(t=>removed.some(u=>u.id===t.item)))
	for(const e of source)e.lineIds.pop()
	assert.deepEqual(defer(ctx).map(p=>p.item),removed.map(u=>u.id))
	assert.deepEqual(ctx.r,r)
	changes.push({page,removed:removed.map(u=>u.id),items:ids,staffConflicts:conflicts.filter(t=>t.staffConflict).map(t=>t.stems[0]),
		newFlags:b.e.flags.foundIds.filter(i=>!a.e.flags.foundIds.includes(i)),removedFalseFlags:a.e.flags.fp-b.e.flags.fp})
}
console.table(totals)
console.log(changes)
fs.writeFileSync(root+'integral-pen-ledgers/audit.json',JSON.stringify({totals,changes},null,'\t'))
