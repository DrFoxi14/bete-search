'use strict'
const {index}=require('./cross-index')
const {openings}=require('./flat-prefix')
const {rasterTips}=require('./ink-tip')
const {primitives}=require('./pen-motifs')
const {enclosed}=require('./fill-ink')
const {separates}=require('./pen-return-cell')
function candidates(input,im){
	const ctx=index(input),{r,g}=ctx,options=[]
	const starts=openings(ctx,im,rasterTips,null,true,primitives(input.res).edges)
	const symbol=id=>r.symbols.find(t=>t.id===id)
	for(const {staff,clef,kind,marks} of starts){
		if(marks.length<3||r.keyFragments.some(t=>t.staff===staff))continue
		const members=marks.slice(0,3)
		const [b,e,a]=members
		if(!b.direct.length||!b.contacts.some(k=>e.contacts.includes(k))||!b.contacts.some(k=>a.contacts.includes(k)))continue
		if(b.right>=e.right||e.right>=a.right||!members.some(m=>m.joints.length))continue
		const peers=r.keyFragments.filter(t=>t.staff!==staff&&t.peers?.length&&symbol(t.clef)?.kind===kind&&
			t.members.length>=members.length&&members.every((m,i)=>{
				const ref=t.members[i]
				return symbol(ref.symbol)?.kind==='bemol'&&m.rows.at(-1)===ref.rows.at(-1)&&ref.rows.every(k=>m.rows.includes(k))
			})).map(t=>t.staff).sort((a,b)=>a-b)
		if(!peers.length)continue
		const heads=members.flatMap(m=>m.heads),stems=members.flatMap(m=>m.stems)
		if(!heads.length||new Set(heads).size!==heads.length||new Set(stems).size!==stems.length)continue
		const implicated=members.filter(m=>m.heads.length)
		const cells=implicated.map(m=>g.faces.filter(f=>f.boundary.edges.some(k=>m.edges.includes(k))&&enclosed(f,im)&&
			separates(m.edges.map(k=>g.edges[k]),g.nodes,f,im.width)).map(f=>f.id))
		if(cells.some(fc=>!fc.length))continue
		const signals=r.signals.filter(t=>t.stems?.some(i=>stems.includes(i))||t.heads?.some(i=>heads.includes(i)))
		if(signals.some(t=>t.source==='pen-common'||t.items?.some(u=>u.kind!=='trăsătură'||
			!r.unexplained.find(q=>q.kind===u.kind&&q.id===u.id)?.edges?.every(i=>members.some(m=>m.edges.includes(i))))))continue
		options.push({staff,clef,peers,heads,stems,members,cells,direct:b.direct})
	}
	return options.filter(p=>!options.some(q=>q!==p&&(p.staff===q.staff||p.stems.some(i=>q.stems.includes(i)))))
}
module.exports={candidates}
module.exports.apply=require('./pen-prefix').apply
