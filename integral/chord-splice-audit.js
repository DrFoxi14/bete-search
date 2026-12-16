'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {stages,name}=require('./beam-stages').select('chord-splice')
const counts={groups:0,before:0,after:0},report=[]
for(const page of pages){
	const [old,next]=stages.map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input,r:input.relations}
	})
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const targets=nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.some(i=>byId.get(i).cls==='beam'))
	const groups=connected(byId,targets.map(n=>({head:n.id})))
	const changes=next.r.signals.slice(old.r.signals.length)
	assert(changes.every(t=>t.kind==='îmbinare-acord'))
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
		for(const [id,value] of old.trace[k]){
			const c=k==='stems'&&changes.find(t=>t.proof.retired.includes(id))
			assert.deepEqual(mapped.get(c?c.proof.stem:id),value)
		}
	}
	if(!n)continue
	for(const k of Object.keys(x))if(!['stems','beams','headStem','stemBeam','cond'].includes(k))assert.deepEqual(y[k],x[k])
	assert.deepEqual(y.stems,{...x.stems,idsr:x.stems.idsr-2*n,tp:x.stems.tp-2*n,dup:x.stems.dup-2*n})
	assert.deepEqual(y.beams,{...x.beams,idsr:x.beams.idsr+n,tp:x.beams.tp+n})
	for(const k of ['headStem','stemBeam']){
		assert.equal(y[k].wrong,x[k].wrong)
		assert.equal(y[k].unverifiable,x[k].unverifiable)
		assert.equal(y[k].recalled,x[k].recalled+(k==='stemBeam'?n:0))
	}
	assert.equal(y.stemBeam.beamCount.wrong,x.stemBeam.beamCount.wrong-3*n)
	assert.equal(y.stemBeam.beamCount.exact,x.stemBeam.beamCount.exact+n)
	const restored=structuredClone(next.r)
	const S=new Map(old.trace.stems),B=new Map(next.trace.beams),H=new Map(next.trace.heads)
	const edges=new Map(next.input.res.graph.edges.map(e=>[e.id,e]))
	function check(ids,ref){
		const t=byId.get(ref)
		let hits=0,total=0
		for(const id of ids){
			const pts=edges.get(id).points
			const matched=pts.filter(([x,y])=>{
				const u=Math.round(x)-t.left,v=Math.round(y)-t.top
				return u>=0&&v>=0&&u<t.w&&v<t.h&&t.mask[u+v*t.w]
			}).length
			assert(matched)
			hits+=matched
			total+=pts.length
		}
		return [hits,total]
	}
	for(const signal of changes.reverse()){
		const {proof:c,before,beam:id}=signal
		const ref=S.get(c.stem),main=B.get(c.beam)[0],short=B.get(id)[0]
		assert(ref!=null&&short!==main)
		for(const i of c.retired){
			assert.equal(S.get(i),ref)
			assert(!restored.stems.some(s=>s.id===i))
			assert(!restored.beamGroups.flat().includes(i))
			assert(!restored.links.beamStem.some(t=>t.stemId===i))
			for(const t of restored.signals)assert(!t.stems?.includes(i)&&!t.near?.includes(i))
			for(const t of [...restored.unexplained,...restored.residual])
				assert(!t.touches?.stems?.includes(i)&&!t.stemContacts?.some(z=>z.stem===i)&&t.assignedStem!==i)
		}
		for(const i of c.heads){
			const h=restored.heads.find(t=>t.id===i)
			assert.equal(h.duration,null)
			assert.deepEqual(h.stems,[c.stem])
			for(const j of [ref,main,short])assert(byId.get(H.get(i)).out.includes(j))
		}
		const s=restored.stems.find(t=>t.id===c.stem)
		assert.deepEqual(restored.signals.pop(),signal)
		const newBeam=restored.beams.pop()
		assert.equal(newBeam.id,id)
		assert.equal(restored.links.beamStem.pop().beamId,id)
		report.push({page,ref,main,short,stemInk:check(s.edges,ref),shortInk:check(newBeam.edges,short),
			mainInk:check(restored.beams.find(t=>t.id===c.beam).edges,main)})
		restored.links.headStem=restored.links.headStem.filter(t=>t.stemId!==c.stem)
		restored.stems=restored.stems.filter(t=>t.id!==c.stem)
		for(const [key,entries] of Object.entries(before)){
			const list=restored.links[key]||restored[key]
			for(const [i,t] of entries){
				if(key==='headStem'||key==='stems')list.splice(i,0,t)
				else list[i]=t
			}
		}
	}
	assert.deepEqual({...next.input,relations:restored},old.input)
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
