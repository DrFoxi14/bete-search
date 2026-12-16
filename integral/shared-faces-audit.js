'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {stages,name}=require('./beam-stages').select('shared-faces')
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
	const changes=next.r.signals.filter(t=>t.kind==='contururi-pe-tijă')
	const n=changes.length,x=old.e,y=next.e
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
	if(!n){
		assert.deepEqual(next.input,old.input)
		assert.deepEqual(y,x)
		continue
	}
	const after=new Map(next.trace.heads)
	for(const [id,v] of old.trace.heads)assert.equal(after.get(id),v)
	assert.equal(after.size,old.trace.heads.length+n)
	for(const k of ['stems','stemIds','beams'])assert.deepEqual(next.trace[k],old.trace[k])
	for(const k in x)if(!['heads','headStem','cond'].includes(k))assert.deepEqual(y[k],x[k])
	const restored=structuredClone(next.r),recovered=[],links=[]
	for(const signal of changes.reverse()){
		const {proof:c,before,heads}=signal
		const refs=heads.map(id=>after.get(id)),shaft=new Map(next.trace.stems).get(c.stem)
		assert.equal(byId.get(shaft).cls,'stem')
		for(const id of refs){
			assert.equal(byId.get(id).cls,'noteheadHalf')
			assert(byId.get(id).out.includes(shaft))
		}
		assert(x.heads.fn.some(t=>t.id===refs[1]))
		recovered.push(refs[1])
		links.push(refs[1]+':'+shaft)
		const [s]=restored.stems.splice(before.stems[0][0],1)
		assert(s.hypothesis&&s.id===c.stem)
		assert.deepEqual(s.heads,heads)
		for(const id of [...heads].reverse()){
			const [link]=restored.links.headStem.splice(id===c.head?before.headStem[0][0]:-1,1)
			assert(link.hypothesis&&link.stemId===c.stem&&link.headId===id)
			const [h]=restored.heads.splice(id===c.head?before.heads[0][0]:-1,1)
			assert(h.id===id&&h.hypothesis&&h.hollow&&h.duration===null)
			assert.deepEqual(h.stems,[c.stem])
		}
		assert.deepEqual(restored.signals.pop(),signal)
		for(const [key,entries] of Object.entries(before)){
			const list=restored.links[key]||restored[key]
			for(const [i,t] of entries)list.splice(i,0,t)
		}
		report.push({page,refs,shaft})
	}
	assert.deepEqual({...next.input,relations:restored},old.input)
	const expected=structuredClone(x.heads)
	expected.tpMain+=n
	expected.idsr+=n
	expected.fn=expected.fn.filter(t=>!recovered.includes(t.id))
	expected.fillConf.noteheadHalf.gol+=2*n
	expected.fillConf.noteheadHalf['plin|gol']-=n
	assert.deepEqual(y.heads,expected)
	assert.deepEqual(y.headStem,{...x.headStem,idsr:x.headStem.idsr+n,ok:x.headStem.ok+n,recalled:x.headStem.recalled+n,
		bothFound:x.headStem.bothFound+n,foundIds:[...x.headStem.foundIds,...links.reverse()]})
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
