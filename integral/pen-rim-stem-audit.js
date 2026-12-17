'use strict'
// Negative control: a stem can bound the hollow it is attached to.
// Inspect exits separately before entertaining a stemless reading.
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const dir='data/int-results/integral-pen-exterior-contour'
const counts={pages:0,endsOnFace:0,realStems:0,noIndependentEnd:0,realWithoutEnd:0}
for(const page of pages){
	const input=JSON.parse(require('node:fs').readFileSync(dir+'/'+page+'.json'))
	const {relations:r,res:{graph:g}}=input
	const t={ledgerIds:[]}
	evalPage(page,dir,t)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const matched=new Map(t.stems),heads=new Map(t.heads)
	const nodes=new Map()
	for(const n of g.nodes){
		const key=[n.x,n.y].join()
		nodes.set(key,nodes.has(key)?null:n)
	}
	counts.pages++
	for(const s of r.stems){
		if(s.heads.length!==1||s.beams.length||s.beamCount)continue
		const h=r.heads.find(q=>q.id===s.heads[0])
		if(!h?.hollow||h.stems.length!==1)continue
		const ends=[[s.x1,s.y1],[s.x2,s.y2]].map(pt=>nodes.get(pt.join()))
		if(!ends.every(Boolean)||ends[0]===ends[1])continue
		const faces=g.faces.filter(f=>f.runs.some(([y,l,z])=>Math.round(h.y)===y&&l<=Math.round(h.x)&&Math.round(h.x)<=z)&&
			ends.every(n=>f.boundary.edges.some(i=>[g.edges[i].a,g.edges[i].b].includes(n.id))))
		if(!faces.length)continue
		counts.endsOnFace++
		if(matched.has(s.id))counts.realStems++
		const shared=ends.some((n,k)=>{
			const other=ends[1-k]
			if(n.degree!==2||n.masses.length)return false
			const edges=g.edges.filter(e=>e.a===n.id||e.b===n.id)
			if(!faces.some(f=>edges.every(e=>f.boundary.edges.includes(e.id))))return false
			if(!edges.some(e=>[e.a,e.b].includes(other.id)))return false
			const staff=r.staves.find(t=>t.id===s.staff)
			return other.through.some(pair=>staff?.rows.some(row=>row.lineIds.some(i=>pair.every(j=>g.edges[j].lineIds.includes(i)))))
		})
		if(shared){
			counts.noIndependentEnd++
			if(matched.has(s.id))counts.realWithoutEnd++
		}
		console.log(page,s.id,byId.get(heads.get(h.id))?.cls,matched.has(s.id),shared)
	}
}
console.log(counts)
