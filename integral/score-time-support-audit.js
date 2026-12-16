'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {source,dir}=require('./score-source')
const read=p=>JSON.parse(fs.readFileSync(p+'.json','utf8'))
const results=[]
assert.equal(pages.length,15)
for(const page of pages){
	const m=read(dir+page+'.fill'),v=read(dir+page+'.voices'),p=read(dir+page+'.time-support')
	const r=read(source+'/'+page).relations
	const trace={}
	evalPage(page,source,trace,{useInkPaths:true})
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const heads=new Map(trace.heads),stems=new Map(trace.stems)
	for(const e of p.events){
		if(e.kind!=='stem'||e.status!=='fixed-under-assumptions')continue
		const t=m.vars[e.id]
		if(t.heads.length!==1||t.retained.length<2)continue
		const h=byId.get(heads.get(t.heads[0])),stem=stems.get(t.ref)
		if(!h||!['noteheadFull','noteheadHalf'].includes(h.cls)||!h.out.includes(stem))continue
		const marks=h.out.map(i=>byId.get(i))
		if(marks.some(n=>n.cls==='beam'||n.cls.startsWith('flag'))||marks.filter(n=>n.cls==='stem').length!==1)continue
		if(nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.includes(stem)).length!==1)continue
		const dots=marks.filter(n=>n.cls==='augmentationDot').length
		const correct=i=>{
			const o=t.choices[i]
			return o.reading!=='unassigned'&&o.hollow===(h.cls==='noteheadHalf')&&!o.count&&!o.flag&&o.d===dots
		}
		if(!t.retained.some(correct)||t.retained.every(correct))continue
		const bars=v.systems[e.support[0].witness.system].bars
		const [a,b]=bars.map(id=>r.barlines.find(t=>t.id===id).U)
		const staff=h.out.find(i=>byId.get(i).cls==='staff')
		const inventory=nodes.filter(n=>{
			const u=r.frame.d[0]*(n.left+n.w/2)+r.frame.d[1]*(n.top+n.h/2)
			return u>a&&u<b&&/^(notehead|rest)/.test(n.cls)&&n.out.includes(staff)
		})
		const expected=inventory.filter(n=>n.cls.startsWith('notehead'))
		const rests=inventory.filter(n=>n.cls.startsWith('rest')).map(n=>[n.id,n.cls])
		const side=v.sides.find(s=>s.bars.join()===bars.join()&&s.events.includes(e.id))
		if(!side)throw Error('Missing local event witness')
		const observedRests=side.events.filter(id=>m.vars[id].kind==='rest').map(id=>m.vars[id].ref)
		const observed=side.events.flatMap(id=>(m.vars[id].heads||[]).map(i=>heads.get(i)))
		const missing=expected.filter(n=>!observed.includes(n.id)).map(n=>[n.id,n.cls])
		const extra=side.events.flatMap(id=>m.vars[id].heads||[]).filter(i=>!expected.some(n=>n.id===heads.get(i)))
		assert.equal(e.duration,null)
		assert.deepEqual(e.retained,t.retained)
		results.push({page,stem:t.ref,head:h.id,bars,missing,extra,rests,observedRests,compatible:e.support.some(q=>correct(q.pick))})
	}
}
fs.writeFileSync(dir+'time-support-audit.json',JSON.stringify(results,null,'\t'))
console.log(results)
