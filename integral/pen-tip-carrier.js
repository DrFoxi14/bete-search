'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	for(const b of r.beams){
		if(b.stems.length!==2||b.lineIds.length!==1||b.multiplicity||new Set(b.stems).size!==2)continue
		const ss=b.stems.map(i=>r.stems.find(s=>s.id===i))
		if(ss.some(s=>!s?.freePoint||s.heads.length!==1||only(s.beams)!==b.id||s.beamCount!==1))continue
		if(!ss.some(s=>s.lineIds.includes(b.lineIds[0])))continue
		const tips=ss.map(s=>only(g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1])))
		if(tips.some(n=>!n)||tips[0]===tips[1])continue
		const [a,c]=tips.map(n=>n.id)
		const bridge=only(at.get(a).filter(e=>e.a+e.b-a===c))
		if(!bridge)continue
		const line=only(edges.get(bridge.id))
		if(line===undefined||r.stems.some(s=>s.lineIds.includes(line))||r.beams.some(q=>q.lineIds.includes(line)))continue
		const prior=g.edges.filter(e=>edges.get(e.id).includes(b.lineIds[0]))
		if(tips.every(n=>at.get(n.id).some(e=>prior.includes(e))))continue
		const shafts=tips.map((n,j)=>at.get(n.id).filter(e=>edges.get(e.id).some(k=>ss[j].lineIds.includes(k))))
		if(shafts.some(list=>!list.length)||!supported([bridge],g.nodes,im))continue
		const shared=r.staves.filter(t=>t.rows.some(row=>row.lineIds.includes(line))).map(t=>t.id)
		out.push({beam:b.id,stems:b.stems,tips:[a,c],edge:bridge.id,line,shared})
	}
	return out.filter(p=>!out.some(q=>p!==q&&p.line===q.line))
}
function apply({res,relations:r},p){
	const i=r.beams.findIndex(b=>b.id===p.beam),prior=r.beams[i]
	const [a,b]=p.tips.map(id=>res.graph.nodes[id])
	r.beams[i]={id:p.beam,kind:'linie',lineId:p.line,lineIds:[p.line],edges:[p.edge],stems:p.stems,
		x1:a.x,y1:a.y,x2:b.x,y2:b.y,hypothesis:true}
	const previous=[]
	for(const id of p.stems){
		const s=r.stems.find(t=>t.id===id),h=r.heads.find(t=>t.id===s.heads[0])
		previous.push({stem:id,alternatives:s.alternatives,head:h.id,duration:h.duration})
		s.alternatives=[...(s.alternatives||[]),{source:'pen-tip-carrier',beamCount:0}]
		h.duration=null
	}
	r.signals.push({kind:'grindă-ambiguă',source:'pen-tip-carrier',stems:p.stems,proof:p,prior,previous,hypothesis:true})
}
module.exports={candidates,apply}
