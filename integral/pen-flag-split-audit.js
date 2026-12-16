'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {candidates,apply}=require('./pen-flag-bundle')
const stages=require('./pen-flag-stages').pair('pen-flag-bundle')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const results=[],totals=stages.map(()=>({found:0,fp:0,stemOk:0,levelOk:0}))
const keys=items=>items.map(t=>t.kind+'/'+t.id).sort()
assert.equal(pages.length,15)
for(const page of pages){
	const [input,after]=stages.map(k=>read('integral-'+k+'/'+page))
	const proofs=candidates(input,decodeGray('data/muscima-pp/images/'+page+'.png'))
	for(const p of proofs)apply(input,p)
	if(proofs.length&&input.brain){
		input.priorBrain=input.brain
		delete input.brain
	}
	assert.deepEqual(input,after)
	const [old,current]=stages.map(k=>read('score-'+k+'/'+page+'.evidence'))
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const r=after.relations
	for(const useInkPaths of [true,false]){
		const [a,b]=stages.map((k,i)=>{
			const trace={flagLinks:[],ledgerIds:[]}
			const report=evalPage(page,root+'integral-'+k,trace,{useInkPaths})
			if(useInkPaths)for(const key of Object.keys(totals[i]))totals[i][key]+=report.flags[key]
			return {trace,...report}
		})
		const {flagLinks:before,...x}=a.trace,{flagLinks:now,...y}=b.trace
		assert.deepEqual(x,y)
		for(const k of ['heads','stems','bars','beams','dots','headStem','stemBeam'])assert.deepEqual(a[k],b[k],page+' '+k)
		assert.equal(a.flags.fp,b.flags.fp)
		assert.equal(b.flags.found-a.flags.found,proofs.length)
		for(const [id,k,l] of before)assert(now.some(([i,j,n])=>id===i&&k===j&&(n===l||proofs.some(p=>p.stem===id))))
		const H=new Map(y.heads),S=new Map(y.stems)
		for(const p of proofs){
			const h=byId.get(H.get(p.head)),stem=S.get(p.stem)
			assert(h.out.includes(stem))
			const flags=h.out.map(k=>byId.get(k)).filter(n=>n.cls.startsWith('flag'))
			assert.equal(flags.length,2)
			const parts=r.signals.filter(t=>t.source==='pen-flag-bundle'&&t.stems.includes(p.stem))
			assert.deepEqual(keys(parts.flatMap(t=>t.items)),keys(parts[0].prior.items))
			assert.equal(parts.length,2)
			const links=now.filter(([i])=>i===p.stem)
			assert.equal(links.length,2)
			const support=[]
			for(const t of parts){
				const n=flags.find(q=>q.cls.startsWith(t.flags===1?'flag8th':'flag16th'))
				assert(links.some(([,id,l])=>id===n.id&&l===t.flags))
				const points=p.arms[t.flags-1].edges.flatMap(i=>after.res.graph.edges[i].points)
				const hit=(node,[x,y])=>maskAt(node,Math.round(x),Math.round(y))
				const strokes=t.items.filter(q=>q.kind==='trăsătură').map(q=>r.unexplained.find(u=>u.kind===q.kind&&u.id===q.id))
				const complete=strokes.filter(u=>{
					const samples=u.edges.flatMap(k=>after.res.graph.edges[k].points)
					return samples.length&&samples.every(point=>hit(n,point))
				})
				assert(complete.length>0)
				const hits=points.filter(point=>hit(n,point)).length
				const shaft=points.filter(point=>!hit(n,point)&&hit(byId.get(stem),point)).length
				const residual=points.filter(point=>!hit(n,point)&&!hit(byId.get(stem),point))
				for(const point of residual)assert(!nodes.some(q=>!q.cls.startsWith('staff')&&hit(q,point)))
				support.push({id:n.id,level:t.flags,hits,shaft,residual,total:points.length,complete:complete.map(u=>u.id)})
			}
			const event=current.find(t=>t.stem===p.stem)
			assert(event.conditional&&event.duration===null)
			const levels=t=>[...new Set(t.options.map(q=>q.flag))]
			for(const level of levels(old.find(t=>t.stem===p.stem)))assert(levels(event).includes(level))
			assert(levels(event).includes(2))
			if(useInkPaths)results.push({page,head:h.id,stem,prior:parts[0].prior.flags,mode:p.mode,support})
		}
	}
}
console.log(JSON.stringify({totals,results}))
fs.writeFileSync(root+'score-pen-flag-bundle/split-audit.json',JSON.stringify({totals,results}))
