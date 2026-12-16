'use strict'
// Evaluation only. Check both ownership and fill before attributing
// a disagreement to one head. A missing match is not a negative label.
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {source,suffix}=require('./rhythm-input')
const report=[],reference=[],counts={}
const hollow=new Map([['noteheadFull',false],['noteheadHalf',true],['noteheadWhole',true]])
const mixed=values=>values.includes(false)&&values.includes(true)
for(const page of pages){
	const trace={}
	evalPage(page,source,trace)
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const {relations:r}=JSON.parse(fs.readFileSync(source+'/'+page+'.json','utf8'))
	const H=new Map(trace.heads),S=new Map(trace.stems)
	const heads=new Map(r.heads.map(h=>[h.id,h]))
	const owners=new Map()
	for(const n of nodes.filter(n=>hollow.has(n.cls)))for(const i of n.out){
		if(byId.get(i).cls!=='stem')continue
		if(!owners.has(i))owners.set(i,[])
		owners.get(i).push(n)
	}
	for(const [id,hs] of owners)if(mixed(hs.map(h=>hollow.get(h.cls)))){
		reference.push({page,id,heads:hs.map(h=>[h.id,h.cls])})
	}
	for(const s of r.stems){
		const hs=s.heads.map(i=>heads.get(i))
		if(!mixed(hs.map(h=>h?.hollow)))continue
		const stem=S.get(s.id)
		const details=hs.map(h=>{
			const n=byId.get(H.get(h.id))
			const linked=n&&stem!=null?n.out.includes(stem):null
			const same=n&&hollow.has(n.cls)?hollow.get(n.cls)===h.hollow:null
			return {id:h.id,hollow:h.hollow,alternatives:h.alternatives,ref:n?.id??null,cls:n?.cls??null,linked,same}
		})
		const key=stem==null?'unmappedStem':details.some(d=>d.linked===false)?'differentOwner':
			details.some(d=>d.ref==null)?'unmappedHead':details.some(d=>d.same===false)?'fillMismatch':'mixedReference'
		if(key==='mixedReference')assert(reference.some(q=>q.page===page&&q.id===stem))
		counts[key]=(counts[key]||0)+1
		report.push({page,id:s.id,stem:stem??null,details,key,beams:s.beams,
			signals:r.signals.filter(t=>t.stems?.includes(s.id)||t.heads?.some(i=>s.heads.includes(i))).map(t=>t.kind)})
	}
}
const sum={pages:pages.length,reference:reference.length,predicted:report.length,counts}
fs.writeFileSync('data/int-results/mixed-fill'+suffix+'.json',JSON.stringify({sum,reference,report},null,2))
console.log(sum)
