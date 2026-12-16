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
	const [old,next]=['stack','shift'].map(stage=>{
		const dir=root+'integral-ledger-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input,r:input.relations}
	})
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const targets=nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.some(i=>byId.get(i).cls==='beam'))
	const groups=connected(byId,targets.map(n=>({head:n.id})))
	for(const group of groups){
		const a=status(group,old.r,old),b=status(group,next.r,next)
		counts.groups++
		if(a.complete){
			counts.before++
			assert(b.complete)
		}
		if(b.complete)counts.after++
		for(const k of ['heads','stems','beams','hs','sb'])for(const pair of a[k])assert(b[k].includes(pair))
	}
	const changes=next.r.signals.slice(old.r.signals.length),n=changes.length
	const x=old.e,y=next.e
	for(const [stage,e] of [['beforeTotals',x],['afterTotals',y]]){
		const sum=counts[stage]??={}
		for(const [k,v] of Object.entries({heads:e.heads.tpMain,falseHeads:e.heads.fp.length,headStem:e.headStem.recalled,
			unverified:e.headStem.unverifiable,wrong:e.headStem.wrong,ledgers:e.ledgers.found,falseLedgers:e.ledgers.fp.length}))
			sum[k]=(sum[k]||0)+v
	}
	if(!n){
		assert.deepEqual(old.input,next.input)
		assert.deepEqual(x,y)
		continue
	}
	const restored={...next.r,heads:next.r.heads.slice(),links:{...next.r.links,headStem:next.r.links.headStem.slice()},
		signals:next.r.signals.slice(0,old.r.signals.length),unexplained:next.r.unexplained.slice(0,old.r.unexplained.length)}
	const added=next.r.unexplained.slice(old.r.unexplained.length)
	assert.equal(added.length,2*n)
	for(const {proof:c,prior,kind} of changes){
		assert.equal(kind,'cap-detașat')
		const h=restored.heads.findIndex(t=>t.id===c.head)
		const j=restored.links.headStem.findIndex(t=>t.headId===c.head&&t.stemId===c.stem)
		assert.equal(restored.links.headStem[j].contact,'detached')
		const head=restored.heads[h]
		restored.heads[h]=prior.head
		restored.links.headStem[j]=prior.link
		assert(head.hypothesis&&head.duration===null&&head.hollow===undefined)
		const id=new Map(next.trace.heads).get(c.head),stem=new Map(next.trace.stems).get(c.stem)
		const ref=byId.get(id),staff=y.clefTruth.find(t=>t.staff===c.staff)
		assert(staff?.strict&&ref.out.includes(staff.gt)&&inside(ref,[head.x,head.y]))
		assert(y.headStem.foundIds.includes(id+':'+stem))
		const group=groups.find(g=>g.heads.includes(id))
		assert(!status(group,old.r,old).complete&&status(group,next.r,next).complete)
		const ledgers=added.filter(t=>t.ledgerHeads.includes(c.head)).map(t=>{
			assert.equal(t.class,'linie-suplimentară')
			const pts=next.input.res.graph.edges.filter(e=>t.edges.includes(e.id)).flatMap(e=>e.points)
			assert(pts.length)
			const marks=nodes.filter(t=>t.cls==='legerLine'&&pts.every(p=>inside(t,p)))
			assert.equal(marks.length,1)
			assert(ref.out.includes(marks[0].id)&&marks[0].in.includes(id))
			return {id:marks[0].id,hits:pts.length}
		})
		assert.equal(new Set(ledgers.map(t=>t.id)).size,2)
		assert(x.heads.fp.some(t=>t.id===c.head&&t.src==='legerLine'&&t.gt===ledgers[0].id))
		report.push({page,id,stem,ledgers})
	}
	assert.deepEqual({...next.input,relations:restored},old.input)
	for(const k of Object.keys(x))if(!['heads','headStem','ledgers','cond'].includes(k))assert.deepEqual(y[k],x[k])
	for(const [i,t] of old.trace.heads)assert.equal(new Map(next.trace.heads).get(i),t)
	for(const k of ['stems','beams'])assert.deepEqual(next.trace[k],old.trace[k])
	assert.deepEqual(y.heads.fp,x.heads.fp.filter(t=>!changes.some(a=>a.proof.head===t.id)))
	assert.equal(y.heads.tpMain,x.heads.tpMain+n)
	assert.equal(y.headStem.recalled,x.headStem.recalled+n)
	assert.equal(y.headStem.unverifiable,x.headStem.unverifiable-n)
	assert.equal(y.headStem.wrong,x.headStem.wrong)
	for(const t of x.headStem.foundIds)assert(y.headStem.foundIds.includes(t))
	assert.deepEqual(y.ledgers.fp,x.ledgers.fp)
	for(const k of ['tp','found'])assert.equal(y.ledgers[k],x.ledgers[k]+2*n)
}
assert(report.length)
fs.writeFileSync(root+'ledger-shift.json',JSON.stringify({counts,report},null,2))
console.log(counts)
