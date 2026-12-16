'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {source,dir}=require('./score-source')
const read=p=>JSON.parse(fs.readFileSync(p+'.json','utf8'))
const {rows}=read(source+'/ladder'),results=[]
assert.equal(pages.length,15)
for(const page of pages){
	const trace={}
	evalPage(page,source,trace,{useInkPaths:true})
	const r=read(source+'/'+page).relations
	const evidence=read(dir+page+'.evidence'),{byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const heads=new Map(trace.heads),stems=new Map(trace.stems)
	for(const t of rows.filter(t=>t.page===page&&['noteheadHalf','noteheadFull'].includes(t.kind))){
		const [head]=t.heads,[stem]=t.stems,hollow=t.kind==='noteheadHalf'
		const dots=byId.get(head).out.filter(i=>byId.get(i).cls==='augmentationDot').length
		const linked=r.links.headStem.filter(l=>heads.get(l.headId)===head&&stems.get(l.stemId)===stem)
		assert.equal(linked.length>0,t.missing.length===0)
		const record={page,head,stem,hollow,dots,linked:!!linked.length,missing:t.missing}
		if(linked.length===1){
			const [l]=linked,h=r.heads.find(q=>q.id===l.headId),s=r.stems.find(q=>q.id===l.stemId)
			const event=evidence.find(e=>e.stem===s.id)
			const correct=o=>o.reading!=='unassigned'&&o.hollow===hollow&&o.d===dots&&!o.flag&&!o.count
			const solo=h.stems.length===1&&s.heads.length===1&&!s.beams.length&&
				r.links.headStem.filter(q=>q.headId===h.id||q.stemId===s.id).length===1
			const fill=h.hollow===hollow&&!h.alternatives?.some(a=>a.fill!=null)
			const available=event.options.some(correct),unique=available&&event.options.every(correct)
			Object.assign(record,{solo,fill,available,unique,local:h.id,shaft:s.id,observed:h.hollow,options:event.options.map(o=>[o.hollow,o.d,o.flag,o.count,o.reading])})
		}
		results.push(record)
	}
}
for(const hollow of [true,false]){
	const group=results.filter(t=>t.hollow===hollow)
	const counts={}
	for(const k of ['linked','solo','fill','available','unique'])counts[k]=group.filter(t=>t[k]).length
	console.log({hollow,total:group.length,...counts,soloAndUnique:group.filter(t=>t.solo&&t.unique).length})
}
fs.writeFileSync(dir+'single-audit.json',JSON.stringify(results,null,'\t'))
