'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('flag-row-cycle')
const root='data/int-results/',report=[]
const counts=stages.map(()=>({gt:0,found:0,fp:0,stemOk:0,levelOk:0}))
for(const page of pages){
	const [old,next]=stages.map((stage,k)=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		for(const key of Object.keys(counts[k]))counts[k][key]+=e.flags[key]
		const read=d=>JSON.parse(fs.readFileSync(d+'/'+page+'.json','utf8'))
		return {trace,e,input:read(dir),rhythm:read(root+'integral-rhythm-'+stage)}
	})
	assert.deepEqual(next.rhythm,old.rhythm)
	assert.deepEqual(next.trace,old.trace)
	const {relations:r,res:{graph:g}}=next.input,a=old.e,b=next.e
	const changes=r.signals.slice(old.input.relations.signals.length)
	if(!changes.length){
		assert.deepEqual(next.input,old.input)
		assert.deepEqual(b,a)
		continue
	}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const H=new Map(next.trace.heads),S=new Map(next.trace.stems)
	for(const second of changes.reverse()){
		assert.equal(r.signals.pop(),second)
		const p=second.proof,i=r.signals.findIndex(q=>q.source===name&&q.stems.includes(p.stem))
		const first=r.signals[i],before=first.before,heads=p.heads.map(id=>H.get(id))
		assert.deepEqual(second.requires,[1])
		assert.deepEqual([first.flags,second.flags],[1,2])
		assert.deepEqual([first,second].flatMap(q=>q.items.map(u=>u.id)).sort(),before.signal.items.map(u=>u.id).sort())
		for(const [k,part] of p.parts.entries()){
			const cls=['flag8th','flag16th'][k]
			const refs=byId.get(heads[0]).out.map(j=>byId.get(j)).filter(n=>n.cls.startsWith(cls))
			assert.equal(refs.length,1)
			const [n]=refs
			assert(b.flags.foundIds.includes(n.id))
			for(const h of heads)assert(byId.get(h).out.includes(n.id)&&byId.get(h).out.includes(S.get(p.stem)))
			const points=part.edges.flatMap(id=>g.edges.find(e=>e.id===id).points)
			const hits=points.map(pt=>pt.map(Math.round)).filter(([x,y])=>n.left<=x&&x<n.left+n.w&&n.top<=y&&y<n.top+n.h&&n.mask[x-n.left+(y-n.top)*n.w]).length
			assert(hits)
			report.push({page,ref:n.id,heads,stem:S.get(p.stem),cls:n.cls,hits,total:points.length})
		}
		r.signals[i]=before.signal
		r.stems[r.stems.findIndex(s=>s.id===p.stem)]=before.stem
		for(const h of before.heads){
			const j=r.heads.findIndex(q=>q.id===h.id)
			assert(r.heads[j].duration===null&&r.heads[j].hypothesis)
			r.heads[j]=h
		}
	}
	assert.deepEqual(next.input,old.input)
	for(const id of a.flags.foundIds)assert(b.flags.foundIds.includes(id))
	const flags={...a.flags,foundIds:b.flags.foundIds}
	for(const key of ['hyp','tp','found','stemOk','levelOk'])flags[key]+=changes.length
	assert.deepEqual(b,{...a,flags,cond:{...a.cond,flagsOnOk:b.cond.flagsOnOk}})
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
