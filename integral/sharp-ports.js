'use strict'
const {openings}=require('./flat-prefix')
const {portSupport}=require('./ink-ports')
const {rasterTips}=require('./ink-tip')
const {evidence}=require('./beam-lanes')

function shared(ctx,im){
	const {g,r,rows}=ctx,{byId,ink}=evidence(ctx,im)
	const used=new Set(r.keyFragments.map(t=>t.staff))
	const starts=openings(ctx,im,rasterTips,portSupport(g,im),true)
	const candidates=[]
	for(const {staff,clef,kind,marks} of starts){
		if(used.has(staff)||!marks.length)continue
		const [m]=marks
		const stems=r.stems.filter(s=>m.stems.includes(s.id))
		const chord=stems.length===1&&m.heads.length>1&&m.direct.length>0
		if((!chord&&stems.length!==2)||stems.some(s=>s.lineIds.length!==1))continue
		const [line]=stems[0].lineIds
		if(stems.some(s=>s.lineIds[0]!==line)||!ink(line).every(e=>m.edges.includes(e.id)||
			chord&&m.contacts.includes(e.id)))continue
		const top=r.staves.find(s=>s.id===staff).rows[0]
		const sides=m.tips.map(i=>{
			const {x,y}=g.nodes[i],dot=v=>x*v[0]+y*v[1]
			return Math.sign(dot(r.frame.n)-top.a-top.b*dot(r.frame.d))
		})
		if(!sides.includes(1)||!sides.includes(-1))continue
		const contacts=m.contacts.map(i=>byId.get(i)).filter(e=>e.lineIds.some(k=>rows.get(k)===staff+'/0'&&ink(k).includes(e)))
		const ports=m.masses.filter(i=>m.forks.includes(-1-i)&&contacts.some(e=>
			[e.a,e.b].some(v=>g.nodes[v].masses.includes(i))))
		if(!ports.length)continue
		candidates.push({staff,clef,kind,marks:[{...m,line,ports}]})
	}
	return require('./sharp-order').single(candidates)
}
module.exports={shared}
