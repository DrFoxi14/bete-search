'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {stages,name}=require('./beam-stages').select('beam-ledger-pair')
const counts={groups:0,before:0,after:0},report=[]
function inside(n,[x,y]){
	const u=Math.round(x)-n.left,v=Math.round(y)-n.top
	return u>=0&&u<n.w&&v>=0&&v<n.h&&n.mask[u+v*n.w]
}
for(const page of pages){
	const [old,next]=stages.map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input,r:input.relations}
	})
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const targets=nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.some(i=>byId.get(i).cls==='beam'))
	const groups=connected(byId,targets.map(n=>({head:n.id})))
	const changes=next.r.signals.filter(t=>t.proof?.supports&&t.proof?.ledger!==undefined&&t.before?.records&&t.proof?.target!==undefined)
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
	}
	if(!n)continue
	for(const k of Object.keys(x))if(!['heads','headStem','ledgers','dots','cond'].includes(k))assert.deepEqual(y[k],x[k])
	const restored=structuredClone(next.r)
	const H=new Map(next.trace.heads),S=new Map(next.trace.stems)
	let ledgers=0,dots=0
	for(const signal of changes.reverse()){
		const {proof:c,before,heads:[id,previous]}=signal
		assert.equal(previous,c.head)
		const refs=[]
		for(const [i,sid] of signal.stems.entries()){
			const hid=signal.heads[i],h=restored.heads.find(t=>t.id===hid)
			const ref=byId.get(H.get(hid)),stem=S.get(sid)
			assert(inside(ref,[h.x,h.y])&&ref.out.includes(stem))
			assert.equal(h.duration,null)
			assert(h.hypothesis)
			assert.deepEqual(h.stems,[sid])
			assert.deepEqual(restored.stems.find(s=>s.id===sid).heads,[hid])
			assert.deepEqual(restored.links.headStem.filter(t=>t.headId===hid),[{headId:hid,stemId:sid,contact:'detached',hypothesis:true}])
			refs.push([ref.id,stem])
		}
		assert(!byId.get(H.get(previous)).out.includes(S.get(c.source)))
		const supports=new Set()
		for(const t of before.records){
			const j=restored.unexplained.findIndex(u=>u.kind===t.kind&&u.id===t.id)
			if(c.supports.includes(t.id)){
				assert.deepEqual(restored.unexplained[j].ledgerHeads,[id])
				const e=next.input.res.graph.edges.find(e=>e.id===t.edges[0])
				const matches=byId.get(H.get(id)).out.map(i=>byId.get(i)).filter(m=>m.cls==='legerLine'&&e.points.some(p=>inside(m,p)))
				assert.equal(matches.length,1)
				supports.add(matches[0].id)
			}
			restored.unexplained[j]=t
		}
		assert.equal(supports.size,c.supports.length)
		ledgers+=supports.size
		restored.heads=restored.heads.filter(h=>h.id!==id)
		restored.heads[restored.heads.findIndex(h=>h.id===previous)]=before.h
		restored.links.headStem=restored.links.headStem.filter(t=>t.headId!==id)
		restored.links.headStem[restored.links.headStem.findIndex(t=>t.headId===previous)]=before.link
		for(const s of before.stems)restored.stems[restored.stems.findIndex(t=>t.id===s.id)]=s
		assert.deepEqual(restored.signals.pop(),signal)
		for(const [j,t] of before.signals){
			if(t.kind==='punct-ambiguu')dots++
			restored.signals.splice(j,0,t)
		}
		report.push({page,refs,supports:[...supports]})
	}
	assert.deepEqual({...next.input,relations:restored},old.input)
	assert.deepEqual(y.heads.fp,x.heads.fp)
	assert.equal(y.heads.tpMain,x.heads.tpMain+n)
	assert.equal(y.headStem.recalled,x.headStem.recalled+2*n)
	assert.equal(y.headStem.wrong,x.headStem.wrong-n)
	assert.equal(y.headStem.unverifiable,x.headStem.unverifiable)
	for(const id of x.headStem.foundIds)assert(y.headStem.foundIds.includes(id))
	assert.equal(y.ledgers.found,x.ledgers.found+ledgers)
	assert.deepEqual(y.ledgers.fp,x.ledgers.fp)
	assert.deepEqual(y.dots.foundIds,x.dots.foundIds)
	assert.equal(y.dots.fp,x.dots.fp-dots)
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
