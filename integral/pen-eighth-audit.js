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
	const trace={flagLinks:[]}
	evalPage(page,source,trace,{useInkPaths:true})
	const r=read(source+'/'+page).relations
	const evidence=read(dir+page+'.evidence'),{byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const heads=new Map(trace.heads),stems=new Map(trace.stems),beams=new Map(trace.beams)
	for(const t of rows.filter(t=>t.page===page&&['pair','flag'].includes(t.kind))){
		const pair=t.kind==='pair',record={...t,linked:!t.missing.length}
		results.push(record)
		if(!record.linked)continue
		const links=t.heads.map((h,i)=>r.links.headStem.filter(l=>heads.get(l.headId)===h&&stems.get(l.stemId)===t.stems[i]))
		if(links.some(a=>a.length!==1))continue
		const ids=links.map(([l])=>l.stemId)
		const groups=r.beams.filter(q=>q.stems.some(i=>ids.includes(i)))
		const flags=trace.flagLinks.filter(([id])=>ids.includes(id))
		const marks=r.signals.filter(t=>t.kind==="steag-ambiguu"&&t.stems.some(i=>ids.includes(i)))
		const exact=pair?groups.length===1&&groups[0].stems.length===2&&ids.every(i=>groups[0].stems.includes(i))&&
			beams.get(groups[0].id)?.length===1&&beams.get(groups[0].id)[0]===t.extra&&!flags.length:
			!groups.length&&flags.length===1&&flags[0][1]===t.extra&&flags[0][2]===1
		record.events=links.map(([l],i)=>{
			const h=r.heads.find(q=>q.id===l.headId),s=r.stems.find(q=>q.id===l.stemId)
			const dots=byId.get(t.heads[i]).out.filter(k=>byId.get(k).cls==='augmentationDot').length
			const options=evidence.find(e=>e.stem===s.id)?.options||[]
			const correct=o=>o.reading!=='unassigned'&&o.hollow===false&&o.d===dots&&o.flag===Number(!pair)&&o.count===Number(pair)
			const solo=h.stems.length===1&&s.heads.length===1&&s.beams.length===Number(pair)&&
				r.links.headStem.filter(q=>q.headId===h.id||q.stemId===s.id).length===1
			const onlyFlagChoice=!pair&&options.some(correct)&&options.some(o=>!o.flag)&&options.every(o=>
				o.reading!=='unassigned'&&o.hollow===false&&o.d===dots&&!o.count&&[0,1].includes(o.flag))
			return {head:h.id,stem:s.id,dots,solo,onlyFlagChoice,available:options.some(correct),unique:!!options.length&&options.every(correct)}
		})
		record.structure=exact&&marks.length===Number(!pair)&&marks.every(t=>t.stems.length===1)&&record.events.every(e=>e.solo)
		record.available=record.events.every(e=>e.available)
		record.unique=record.structure&&record.events.every(e=>e.unique)
	}
}
for(const kind of ['pair','flag']){
	const group=results.filter(t=>t.kind===kind)
	const counts={kind,total:group.length}
	for(const k of ['linked','structure','available','unique'])counts[k]=group.filter(t=>t[k]).length
	if(kind==='flag')counts.onlyFlagChoice=group.filter(t=>t.structure&&t.events[0].onlyFlagChoice).length
	console.log(counts)
}
fs.writeFileSync(dir+'eighth-audit.json',JSON.stringify(results,null,'\t'))
