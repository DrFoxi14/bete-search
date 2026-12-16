'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {stages,name}=require('./beam-stages').select('grid-mass')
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
	const changes=next.r.signals.filter(t=>t.symbol!=null&&next.r.symbols.slice(old.r.symbols.length).some(z=>z.id===t.symbol)&&t.proof?.proof?.corners)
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
	assert.deepEqual(next.trace,old.trace)
	for(const k of Object.keys(x))if(!['heads','stems','headStem','stemBeam','coreFP','cond','cannib'].includes(k))assert.deepEqual(y[k],x[k])
	if(!n)continue
	const restored=structuredClone(next.r)
	const added=restored.links.accidentalHead.splice(old.r.links.accidentalHead.length)
	let removed=0
	const accepted=new Set()
	for(const signal of changes.reverse()){
		const {proof:c,before}=signal
		const mark=restored.symbols.pop()
		assert(mark.hypothesis&&mark.kind==='diez'&&mark.id===signal.symbol)
		const fp=x.heads.fp.find(f=>f.id===c.head),ref=byId.get(fp.gt)
		assert.equal(ref.cls,'accidentalSharp')
		assert(!accepted.has(ref.id))
		accepted.add(ref.id)
		const g=next.input.res.graph
		const inside=([x,y])=>{
			const u=Math.round(x)-ref.left,v=Math.round(y)-ref.top
			return u>=0&&v>=0&&u<ref.w&&v<ref.h&&ref.mask[u+v*ref.w]
		}
		const samples=mark.edges.flatMap(i=>g.edges.find(e=>e.id===i).points)
		for(const id of mark.edges)assert(g.edges.find(e=>e.id===id).points.some(inside))
		for(const v of c.proof.corners)assert(inside([g.nodes[v].x,g.nodes[v].y]))
		const m=g.masses[c.proof.mass]
		assert(inside([m.x,m.y]))
		const links=added.filter(l=>l.symbol===mark.id)
		assert(links.length<=1)
		for(const l of links){
			assert(l.hypothesis&&ref.in.includes(new Map(next.trace.heads).get(l.head)))
			assert(!ref.in.some(i=>byId.get(i).cls==='keySignature'))
		}
		assert(x.stems.fp.some(t=>t.id===c.stem))
		assert(!restored.stems.some(s=>s.id===c.stem))
		assert(!restored.beamGroups.flat().includes(c.stem))
		assert(!restored.links.beamStem.some(t=>t.stemId===c.stem))
		assert(!restored.beams.some(t=>t.stems.includes(c.stem)))
		for(const t of [...restored.unexplained,...restored.residual]){
			assert(!t.touches?.heads?.includes(c.head)&&!t.touches?.stems?.includes(c.stem))
			assert(!t.stemContacts?.some(z=>z.stem===c.stem))
		}
		removed+=before.beamStem.entries.length
		assert.deepEqual(restored.signals.pop(),signal)
		for(const [key,{entries,remove}] of Object.entries(before)){
			const list=restored.links[key]||restored[key]
			for(const [i,t] of entries)if(remove)list.splice(i,0,t)
			else list[i]=t
		}
		report.push({page,ref:ref.id,head:links.map(t=>new Map(next.trace.heads).get(t.head)),hits:samples.filter(inside).length,samples:samples.length})
	}
	assert.deepEqual({...next.input,relations:restored},old.input)
	for(const [k,id] of [['heads','head'],['stems','stem']])
		assert.deepEqual(y[k],{...x[k],idsr:x[k].idsr-n,fp:x[k].fp.filter(t=>!changes.some(q=>q.proof[id]===t.id))})
	assert.deepEqual(y.headStem,{...x.headStem,idsr:x.headStem.idsr-n,unverifiable:x.headStem.unverifiable-n})
	assert.deepEqual(y.stemBeam,{...x.stemBeam,unverifiable:x.stemBeam.unverifiable-removed})
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
