'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {stages,name}=require('./beam-stages').select('rest-double-hook')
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
	const changes=next.r.signals.filter(t=>t.symbol!=null&&next.r.symbols.slice(old.r.symbols.length).some(z=>z.id===t.symbol))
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
	if(!n){
		assert.deepEqual(y,x)
		continue
	}
	const restored=structuredClone(next.r)
	assert.deepEqual(restored.links.accidentalHead,old.r.links.accidentalHead)
	let removed=0
	const accepted=new Set()
	for(const signal of changes.reverse()){
		const {proof:c,before}=signal
		const mark=restored.symbols.pop()
		assert(mark.hypothesis&&mark.kind===(name==='rest-fork-open'?'pauză-optime':'pauză-șaisprezecime')&&mark.duration===null&&mark.id===signal.symbol)
		const refs=c.heads.map(i=>x.heads.fp.find(f=>f.id===i).gt)
		assert.equal(new Set(refs).size,1)
		const ref=byId.get(refs[0])
		assert.equal(ref.cls,name==='rest-fork-open'?'rest8th':'rest16th')
		assert(!accepted.has(ref.id))
		accepted.add(ref.id)
		const g=next.input.res.graph
		const inside=([x,y])=>{
			const u=Math.round(x)-ref.left,v=Math.round(y)-ref.top
			return u>=0&&v>=0&&u<ref.w&&v<ref.h&&ref.mask[u+v*ref.w]
		}
		const samples=mark.edges.flatMap(i=>g.edges.find(e=>e.id===i).points)
		for(const id of mark.edges)assert(g.edges.find(e=>e.id===id).points.some(inside))
		for(const id of mark.masses){
			const m=g.masses[id]
			assert(inside([m.x,m.y]))
		}
		assert(x.stems.fp.some(t=>t.id===c.stem))
		assert(x.coreFP.some(t=>t.kind==='stem'&&t.id===c.stem&&t.gt===ref.id))
		assert.deepEqual(x.cannib.find(t=>t.id===ref.id).eaten,{head:c.heads.length,stem:1})
		assert.equal(y.cannib.find(t=>t.id===ref.id).eaten,null)
		assert(!restored.stems.some(s=>s.id===c.stem))
		assert(!restored.beamGroups.flat().includes(c.stem))
		assert(!restored.links.beamStem.some(t=>t.stemId===c.stem))
		assert(!restored.beams.some(t=>t.stems.includes(c.stem)))
		for(const t of [...restored.unexplained,...restored.residual]){
			assert(!t.touches?.heads?.some(i=>c.heads.includes(i))&&!t.touches?.stems?.includes(c.stem))
			assert(!t.stemContacts?.some(z=>z.stem===c.stem))
		}
		removed+=c.heads.length
		assert.deepEqual(restored.signals.pop(),signal)
		for(const [key,{entries,remove}] of Object.entries(before)){
			const list=restored.links[key]||restored[key]
			for(const [i,t] of entries)if(remove)list.splice(i,0,t)
			else list[i]=t
		}
		report.push({page,ref:ref.id,heads:c.heads,stem:c.stem,hits:samples.filter(inside).length,samples:samples.length})
	}
	assert.deepEqual({...next.input,relations:restored},old.input)
	for(const k of ['heads','stems']){
		const drop=changes.flatMap(q=>k==='heads'?q.proof.heads:[q.proof.stem])
		assert.deepEqual(y[k],{...x[k],idsr:x[k].idsr-drop.length,fp:x[k].fp.filter(t=>!drop.includes(t.id))})
	}
	assert.deepEqual(y.headStem,{...x.headStem,idsr:x.headStem.idsr-removed,unverifiable:x.headStem.unverifiable-removed})
	assert.deepEqual(y.stemBeam,x.stemBeam)
	assert.deepEqual(y.coreFP,x.coreFP.filter(t=>t.kind!=='stem'||!changes.some(q=>q.proof.stem===t.id)))
	assert.deepEqual(y.cannib.filter(t=>!accepted.has(t.id)),x.cannib.filter(t=>!accepted.has(t.id)))
	const expected=structuredClone(x.cond)
	expected.heads.fp=expected.heads.fp.filter(t=>!changes.some(q=>q.proof.heads.includes(t.id)))
	expected.heads.idsr-=removed
	expected.stems.idsr-=n
	// Conditional stem errors are reported by source class only.
	for(const id of accepted){
		const i=expected.stems.fp.indexOf(byId.get(id).cls)
		assert(i>=0)
		expected.stems.fp.splice(i,1)
	}
	expected.stems.fp.sort()
	const actual=structuredClone(y.cond)
	actual.stems.fp.sort()
	expected.cannib.pauze.eaten-=n
	assert.deepEqual(actual,expected)
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
