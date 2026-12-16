'use strict'
// Audit only. Look for individual strokes inside distinct reference flags
// belonging to the very same matched head and stem.
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const dir=process.argv.includes('--pen-flag-bundle')?'data/int-results/integral-pen-flag-bundle':'data/int-results/integral-pen-flag-shared-end'
const bundles=[]
for(const page of pages){
	const {relations:r,res}=JSON.parse(fs.readFileSync(dir+'/'+page+'.json'))
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const trace={flagLinks:[]}
	evalPage(page,dir,trace,{useInkPaths:true})
	const H=new Map(trace.heads),S=new Map(trace.stems)
	for(const t of r.signals.filter(t=>t.kind==='steag-ambiguu'&&t.stems?.length===1)){
		const s=r.stems.find(s=>s.id===t.stems[0])
		if(!s||!S.has(s.id))continue
		const owners=s.heads.map(k=>byId.get(H.get(k))).filter(h=>h?.out.includes(S.get(s.id)))
		const flags=[...new Set(owners.flatMap(h=>h.out))].map(k=>byId.get(k)).filter(n=>n.cls.startsWith('flag'))
		if(flags.length<2)continue
		const parts=[]
		for(const item of t.items.filter(i=>i.kind==='trăsătură')){
			const stroke=r.unexplained.find(q=>q.id===item.id&&q.kind===item.kind)
			const points=stroke.edges.flatMap(k=>res.graph.edges[k].points)
			if(!points.length)continue
			const hits=flags.filter(n=>points.every(([x,y])=>maskAt(n,Math.round(x),Math.round(y))))
			if(hits.length===1)parts.push({stroke:item.id,flag:hits[0].id,samples:points.length})
		}
		if(new Set(parts.map(p=>p.flag)).size<2)continue
		bundles.push({page,stem:s.id,reference:S.get(s.id),level:t.flags,source:t.source,
			matched:trace.flagLinks.filter(a=>a[0]===s.id),parts})
	}
}
fs.writeFileSync(dir+'/bundles.json',JSON.stringify(bundles))
console.log(JSON.stringify(bundles))
