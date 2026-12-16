'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {dir,source}=require('./score-source')
const read=p=>JSON.parse(fs.readFileSync(dir+p+'.json','utf8'))
const {absent}=read('evidence-audit')
const stats={groups:0,stems:0,completeReference:0,joint:0,additional:0,incorrectAlternatives:0}
const report=[]
for(const page of pages){
	const trace={}
	evalPage(page,source,trace)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const heads=new Map(trace.heads),stems=new Map(trace.stems)
	const data=read(page+'.bridges'),events=read(page+'.evidence'),seen=new Set()
	const r=JSON.parse(fs.readFileSync(source+'/'+page+'.json','utf8')).relations
	for(const g of data){
		stats.groups++
		assert(g.conditional&&g.duration===null)
		const t=r.signals[g.signal]
		assert.equal(t.kind,'punte-deschisă')
		assert.deepEqual(new Set(t.stems),new Set(g.stems))
		const [bridge,...vars]=g.vars
		for(const v of vars){
			assert(!seen.has(v.stem))
			seen.add(v.stem)
			assert(v.choices.every(q=>q.duration===null))
		}
		for(const w of g.witnesses){
			const taken=bridge.choices[w[0]]
			for(const [i,v] of vars.entries())assert.equal(v.choices[w[i+1]].count,Number(taken.includes(v.stem)))
		}
		for(const [i,indices] of g.support.entries()){
			assert.deepEqual(indices,[...new Set(g.witnesses.map(w=>w[i]))].sort((a,b)=>a-b))
		}
		const additional=[],marks=[]
		for(const v of vars){
			stats.stems++
			const owners=v.heads.map(i=>byId.get(heads.get(i)))
			if(!owners.every(n=>n&&['noteheadFull','noteheadHalf'].includes(n.cls)&&n.out.includes(stems.get(v.stem))))continue
			const attached=owners.map(n=>n.out.map(i=>byId.get(i)))
			if(attached.some(a=>a.some(n=>n.cls.startsWith('flag'))))continue
			const fits=q=>owners.every((n,i)=>q.hollow===(n.cls==='noteheadHalf')&&!q.flag&&
				q.count===attached[i].filter(o=>o.cls==='beam').length&&
				q.d===attached[i].filter(o=>o.cls==='augmentationDot'&&o.in.includes(n.id)).length)
			const old=events.find(t=>t.stem===v.stem).options
			const valid=v.choices.filter(fits)
			const newOptions=v.choices.filter(q=>!old.some(a=>a.count===q.count&&a.d===q.d&&!a.flag&&!a.hollow))
			stats.incorrectAlternatives+=newOptions.filter(q=>!fits(q)).length
			if(valid.length){
				const ids=attached[0].filter(n=>n.cls==='beam').map(n=>n.id)
				if(attached.every(a=>ids.every(id=>a.some(n=>n.id===id))))marks.push({stem:v.stem,ids})
			}
			if(newOptions.some(fits)&&absent.some(t=>t.page===page&&t.stem===v.stem&&t.reason==='count')){
				additional.push(v.stem)
				stats.additional++
			}
		}
		const complete=vars.every(v=>v.heads.every(i=>{
			const n=byId.get(heads.get(i))
			return n&&['noteheadFull','noteheadHalf'].includes(n.cls)&&n.out.includes(stems.get(v.stem))
		}))
		const joint=complete&&marks.length===vars.length&&new Set(marks.flatMap(m=>m.ids)).size<=1&&
			bridge.choices.some(a=>marks.every(m=>a.includes(m.stem)===!!m.ids.length))
		if(complete)stats.completeReference++
		if(joint)stats.joint++
		report.push({page,stems:g.stems,additional,complete,joint})
	}
}
console.log(stats)
fs.writeFileSync(dir+'bridge-audit.json',JSON.stringify({stats,report},null,'\t'))
