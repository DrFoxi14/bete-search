'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {candidates,apply}=require('./pen-flag-crossing')
const stages=require('./pen-flag-stages').pair('pen-flag-crossing')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const results=[],totals=stages.map(()=>({found:0,fp:0,stemOk:0,levelOk:0}))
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
		assert.equal(b.flags.found-a.flags.found,proofs.filter(p=>p.groups.length===2).length)
		for(const [id,k,l] of before)assert(now.some(([i,j,n])=>id===i&&k===j&&(n===l||proofs.some(p=>p.stem===id))))
		const H=new Map(y.heads),S=new Map(y.stems)
		for(const p of proofs){
			const matchedStem=S.get(p.stem),h=byId.get(H.get(p.head))
			const links=now.filter(([i])=>i===p.stem)
			const parts=r.signals.filter(t=>t.source==='pen-flag-crossing'&&t.stems.includes(p.stem))
			assert.equal(parts.length,p.groups.length)
			assert.equal(links.length,parts.length)
			const prior=parts[0].prior
			assert(prior.items.every(item=>parts.some(t=>t.items.some(q=>q.kind===item.kind&&q.id===item.id))||
				item.kind==='masă'&&item.id===p.mass||item.kind==='trăsătură'&&item.id===p.crossing))
			const owners=nodes.filter(n=>n.cls.startsWith('notehead')&&links.every(([,id])=>n.out.includes(id)))
			assert.equal(owners.length,1)
			const owner=owners[0]
			const stems=owner.out.filter(i=>byId.get(i).cls==='stem')
			assert.equal(stems.length,1)
			const stem=stems[0]
			if(useInkPaths||matchedStem!==undefined)assert.equal(matchedStem,stem)
			else console.log(page,'unmatched chord',p.stem,'reference',stem)
			if(h)assert.equal(h.id,owner.id)
			const flags=owner.out.map(k=>byId.get(k)).filter(n=>n.cls.startsWith('flag'))
			assert.equal(flags.length,links.length)
			const support=[]
			for(const t of parts){
				const n=flags.find(q=>q.cls.startsWith(t.flags===1?'flag8th':'flag16th'))
				assert(links.some(([,id,l])=>id===n.id&&l===t.flags))
				const strokes=t.items.map(i=>r.unexplained.find(q=>q.kind===i.kind&&q.id===i.id))
				const points=strokes.flatMap(u=>u.edges.flatMap(i=>after.res.graph.edges[i].points))
				const hit=(node,[x,y])=>maskAt(node,Math.round(x),Math.round(y))
				const hits=points.filter(point=>hit(n,point)).length
				assert(hits>0)
				const shaft=points.filter(point=>!hit(n,point)&&hit(byId.get(stem),point)).length
				const residual=points.filter(point=>!hit(n,point)&&!hit(byId.get(stem),point))
				for(const point of residual)assert(!nodes.some(q=>!q.cls.startsWith('staff')&&hit(q,point)))
				support.push({id:n.id,level:t.flags,hits,shaft,residual,total:points.length})
			}
			const event=current.find(t=>t.stem===p.stem)
			assert(event.conditional&&event.duration===null)
			const levels=t=>[...new Set(t.options.map(q=>q.flag))]
			for(const level of levels(old.find(t=>t.stem===p.stem)))assert(levels(event).includes(level))
			assert(levels(event).includes(flags.length))
			if(useInkPaths)results.push({page,head:h?.id??null,reference:owner.id,stem,prior:parts[0].prior.flags,mode:p.mode,support})
		}
	}
}
console.log(JSON.stringify({totals,results}))
fs.writeFileSync(root+'score-pen-flag-crossing/crossing-audit.json',JSON.stringify({totals,results}))
