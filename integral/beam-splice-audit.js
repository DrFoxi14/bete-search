'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {stages,name}=require('./beam-stages').select('beam-splice')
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
	assert(changes.every(t=>t.kind==='îmbinare-tijă'))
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
			const c=k==='stems'&&changes.find(t=>t.proof.beamSide===id)
			assert.deepEqual(mapped.get(c?c.proof.headSide:id),value)
		}
	}
	if(!n)continue
	for(const k of Object.keys(x))if(!['stems','stemBeam','cond'].includes(k))assert.deepEqual(y[k],x[k])
	assert.deepEqual(y.stems,{...x.stems,idsr:x.stems.idsr-n,tp:x.stems.tp-n,dup:x.stems.dup-n})
	const duplicates=changes.flatMap(t=>t.before.stems.find(([,s])=>s.id===t.proof.headSide)[1].beams).length
	assert.deepEqual({...y.stemBeam,ok:y.stemBeam.ok+duplicates,beamCount:null},{...x.stemBeam,beamCount:null})
	assert.equal(y.stemBeam.beamCount.wrong,x.stemBeam.beamCount.wrong-n)
	assert.equal(y.stemBeam.beamCount.exact,x.stemBeam.beamCount.exact)
	const restored=structuredClone(next.r)
	const S=new Map(old.trace.stems),B=new Map(old.trace.beams)
	for(const signal of changes.reverse()){
		const {proof:c,before}=signal
		const ref=S.get(c.headSide)
		assert(ref!=null&&ref===S.get(c.beamSide))
		const s=restored.stems.find(t=>t.id===c.headSide)
		assert(!restored.stems.some(t=>t.id===c.beamSide))
		assert(!restored.beamGroups.flat().includes(c.beamSide))
		assert(!restored.links.beamStem.some(t=>t.stemId===c.beamSide))
		for(const t of restored.unexplained){
			assert(!t.touches?.stems?.includes(c.beamSide)&&!t.stemContacts?.some(z=>z.stem===c.beamSide))
		}
		for(const t of restored.signals)assert(!t.stems?.includes(c.beamSide)&&!t.near?.includes(c.beamSide))
		for(const q of restored.beamGroups)assert(!q.includes(c.beamSide)&&q.filter(i=>i===s.id).length<=1)
		for(const i of s.heads){
			assert.equal(restored.heads.find(t=>t.id===i).duration,null)
			if(before.headStem.some(([,l])=>l.headId===i))
				assert.equal(restored.links.headStem.find(t=>t.stemId===s.id&&t.headId===i).contact,'detached')
			const h=byId.get(new Map(next.trace.heads).get(i))
			assert(h.out.includes(ref))
			for(const j of s.beams){
				assert(B.get(j)?.every(k=>h.out.includes(k)))
				assert(restored.beams.find(t=>t.id===j).stems.includes(s.id))
				assert(restored.links.beamStem.some(t=>t.beamId===j&&t.stemId===s.id))
			}
		}
		assert.deepEqual(restored.signals.pop(),signal)
		const [pos,tail]=before.stems.find(([,t])=>t.id===c.beamSide)
		restored.stems.splice(pos,0,tail)
		const original=before.stems.find(([,t])=>t.id===s.id)[1]
		for(const [i,l] of before.beamStem)if(original.beams.includes(l.beamId))
			restored.links.beamStem.splice(i,0,l)
		for(const [key,entries] of Object.entries(before)){
			const list=restored.links[key]||restored[key]
			for(const [i,t] of entries)list[i]=t
		}
		report.push({page,ref,joint:c.joint})
	}
	assert.deepEqual({...next.input,relations:restored},old.input)
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
