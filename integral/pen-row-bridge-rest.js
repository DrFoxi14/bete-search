'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=j=>at.get(j)||[]
	const U=j=>r.frame.d[0]*g.nodes[j].x+r.frame.d[1]*g.nodes[j].y
	for(const t of r.unexplained){
		if(t.kind!=='trăsătură'||t.class||t.assignedStem!=null||t.edges.length!==3||!t.touches)continue
		if(['heads','stems','beams','barlines','masses'].some(k=>t.touches[k]?.length))continue
		if(r.symbols.some(s=>s.edges?.some(i=>t.edges.includes(i)))||r.signals.some(s=>s.items?.some(q=>q.kind===t.kind&&q.id===t.id)))continue
		const contact=only(t.touches.rows||[])
		if(!contact)continue
		const [staff,j]=contact,st=r.staves.find(s=>s.id===staff)
		if(!st||j+1!==(st.rows.length-1)/2)continue
		const mark=t.edges.map(k=>g.edges[k]),nodes=[...new Set(mark.flatMap(e=>[e.a,e.b]))]
		if(nodes.length!==4||nodes.some(v=>g.nodes[v].masses.length))continue
		const middle=only(mark.filter(e=>[e.a,e.b].every(v=>arms(v).length===3)))
		if(!middle)continue
		const ends=[middle.a,middle.b].sort((a,b)=>U(a)-U(b))
		const exits=ends.map((v,k)=>{
			const tail=only(arms(v).filter(e=>e!==middle&&mark.includes(e)))
			const rail=only(arms(v).filter(e=>!mark.includes(e)))
			if(!tail||!rail||!edges.get(rail.id).some(i=>st.rows[j].lineIds.includes(i)))return
			if(!g.nodes[v].through.some(pair=>pair.includes(middle.id)&&pair.includes(tail.id)))return
			if(arms(other(tail,v)).length!==1)return
			if(k?U(other(rail,v))<=U(v):U(other(rail,v))>=U(v))return
			return rail
		})
		if(exits.some(e=>!e)||!supported([...mark,...exits],g.nodes,im))continue
		const bars=r.barlines.filter(b=>b.staves.includes(staff)).sort((a,b)=>a.U-b.U)
		const left=bars.filter(b=>nodes.every(v=>U(v)>b.U)).at(-1),right=bars.find(b=>nodes.every(v=>U(v)<b.U))
		if(!left||!right||bars.indexOf(right)!==bars.indexOf(left)+1)continue
		out.push({staff,bars:[left.id,right.id],stroke:t.id,edges:t.edges,ports:exits.map(e=>e.id)})
	}
	return out
}
function apply({relations:r},proof){
	const id=1+Math.max(-1,...r.symbols.map(t=>t.id)),{mark}=proof
	const shared={hypothesis:true,source:'pen-row-bridge-rest'}
	r.symbols.push({...shared,id,staff:mark.staff,kind:'pauză-ambiguă',edges:mark.edges,masses:[],strokes:[mark.stroke],duration:null})
	r.signals.push({...shared,kind:'atribuire-ambiguă',symbol:id,heads:[],stems:[],proof})
}
module.exports={candidates,apply}
