'use strict'
const {pixels}=require('./gap-mass')
const {primitives}=require('./pen-motifs')
const {sampled}=require('./anchor-cycle')
const {continuous}=require('./beam-sets')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at}=primitives(res),out=[]
	const U=n=>n.x*r.frame.d[0]+n.y*r.frame.d[1]
	const used=new Set([...r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='masă').map(i=>i.id)),...r.symbols.flatMap(t=>t.masses||[])])
	for(const s of r.stems){
		if(!(s.branchContacts?.length>1)||r.signals.some(t=>t.kind.startsWith('punct')&&(t.stems?.includes(s.id)||t.heads?.some(i=>s.heads.includes(i)))))continue
		const st=r.staves.find(t=>t.id===s.staff)
		const marks=[]
		for(const {head,node} of s.branchContacts){
			const h=r.heads.find(q=>q.id===head)
			if(!h||h.staff!==s.staff||only(h.stems)!==s.id||!s.heads.includes(head))continue
			for(const e of at.get(node)||[]){
				const v=other(e,node),id=only(g.nodes[v].masses)
				if(id===undefined||used.has(id))continue
				const m=g.masses[id]
				if(m.holes||m.nodes.length!==2||!m.runs.length||U(m)<=Math.max(U(h),U(g.nodes[node])))continue
				const w=m.nodes.find(i=>i!==v),exit=only(at.get(w)||[])
				if(!exit||exit===e||!m.through.some(pair=>pair.includes(e.id)&&pair.includes(exit.id)))continue
				if(!(U(g.nodes[other(exit,w)])>U(m)))continue
				const row=only(st.rows.flatMap((q,i)=>q.lineIds.some(k=>e.lineIds.includes(k)&&exit.lineIds.includes(k))?[i]:[]))
				if(row===undefined)continue
				const u=r.unexplained.find(q=>q.kind==='masă'&&q.id===id)
				if(!u||u.class||!u.touches.rows.some(([a,b])=>a===st.id&&b===row)||['heads','stems','beams','barlines'].some(k=>u.touches[k].length))continue
				if(!continuous([sampled(e),sampled(exit),{a:v,b:w,points:pixels(m)}],g.nodes,im))continue
				marks.push({head,node,row,id,edges:[e.id,exit.id]})
			}
		}
		if(marks.length<2||new Set(marks.map(q=>q.head)).size!==marks.length||
			new Set(marks.map(q=>q.row)).size!==marks.length||new Set(marks.map(q=>q.id)).size!==marks.length)continue
		out.push({stem:s.id,marks})
	}
	return out.filter(p=>!out.some(q=>p!==q&&q.marks.some(m=>p.marks.some(n=>n.id===m.id))))
}
function apply({relations:r},p){
	const prior=r.heads.filter(h=>h.stems.includes(p.stem)).map(h=>({head:h.id,duration:h.duration}))
	for(const h of r.heads)if(h.stems.includes(p.stem))h.duration=null
	for(const m of p.marks)r.signals.push({kind:'punct-ambiguu',source:'pen-row-chord-dots',dots:1,
		items:[{kind:'masă',id:m.id}],heads:[m.head],stems:[p.stem],proof:m,prior,
		readings:['fără punct','1 punct'],hypothesis:true})
}
module.exports={candidates,apply}
