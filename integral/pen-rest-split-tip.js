'use strict'
const {parts}=require('./pen-rest-junction')
const {primitives}=require('./pen-motifs')
const {pixels}=require('./gap-mass')
const {supported}=require('./anchor-cycle')
const {retire}=require('./pen-competing')
const only=a=>a.length===1?a[0]:undefined
const xy=n=>[n.x,n.y]
const other=(e,v)=>e.a+e.b-v
function candidates(input,im){
	const {res,relations:r}=input,g=res.graph,{edges,at}=primitives(res),out=[]
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const V=([x,y])=>x*r.frame.n[0]+y*r.frame.n[1]
	const ink=([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]
	for(const {st,group,es,free,forks,joints,arms} of parts(input,im)){
		if(free.length!==4||forks.length!==2||joints.size!==1||!forks.every(i=>arms(i).length===3))continue
		const [[v,row]]=joints,q=st.rows[row]
		const band=i=>V(xy(g.nodes[i]))-q.a-q.b*U(xy(g.nodes[i]))
		const [a,b]=forks.sort((i,j)=>band(i)-band(j))
		if(!(band(a)<0&&band(b)>0)||!forks.every(i=>arms(i).some(e=>other(e,i)===v)))continue
		if(!g.nodes[v].through.some(pair=>arms(v).every(e=>pair.includes(e.id))))continue
		const path=only(g.nodes[a].through.filter(pair=>pair.every(i=>arms(a).some(e=>e.id===i))))
		if(!path||!path.some(i=>other(g.edges[i],a)===v))continue
		const carrier=only(edges.get(arms(b)[0].id).filter(k=>!st.rows.some(t=>t.lineIds.includes(k))&&
			arms(b).every(e=>edges.get(e.id).includes(k))&&arms(a).every(e=>edges.get(e.id).includes(k)===path.includes(e.id))))
		if(carrier===undefined)continue
		out.push({form:'rest',staff:st.id,edges:es.map(e=>e.id),strokes:group.map(t=>t.id),carrier,forks:[a,b],joint:v})
	}
	for(const s of r.stems){
		if(!s.freePoint||!s.headPoint||s.beams.length||s.beamCount||s.alternatives?.length)continue
		const h=r.heads.find(q=>q.id===only(s.heads)),st=r.staves.find(t=>t.id===s.staff)
		if(!h||!st||h.staff!==s.staff||only(h.stems)!==s.id||!only(r.links.headStem.filter(t=>t.stemId===s.id&&t.headId===h.id)))continue
		if(Object.entries(r.links).some(([k,arr])=>k!=='headStem'&&Array.isArray(arr)&&arr.some(t=>
			t.head===h.id||t.headId===h.id||t.stem===s.id||t.stemId===s.id)))continue
		if(r.signals.some(t=>(t.stems?.includes(s.id)||t.heads?.includes(h.id))&&!(t.kind==='umplere-ambiguă'&&only(t.stems)===s.id&&only(t.heads)===h.id)))continue
		const m=only(g.masses.filter(q=>q.x===h.x&&q.y===h.y)),row=st.rows.at(-1)
		if(!m||!m.runs.length||!pixels(m).every(ink))continue
		const outside=p=>V(p)>row.a+row.b*U(p)
		if(!outside(xy(h))||!outside(s.freePoint))continue
		const a=only(m.nodes.filter(i=>xy(g.nodes[i]).join()===s.headPoint.join()))
		if(a===undefined||at.get(a)?.length!==3)continue
		const through=only(m.through.filter(pair=>pair.every(i=>at.get(a).some(e=>e.id===i))))
		if(!through||!through.some(i=>xy(g.nodes[other(g.edges[i],a)]).join()===s.freePoint.join()))continue
		const staff=only(m.through.filter(pair=>pair.every(i=>edges.get(i).some(k=>row.lineIds.includes(k)))))
		if(!staff||staff.some(i=>through.includes(i)))continue
		const turn=only(m.through.filter(pair=>pair.some(i=>at.get(a).some(e=>e.id===i))&&pair.every(i=>!through.includes(i)&&!staff.includes(i))))
		if(!turn)continue
		const es=[...new Set(m.nodes.flatMap(i=>at.get(i)||[]))].filter(e=>!staff.includes(e.id))
		if(!es.every(e=>[e.a,e.b].every(v=>v===a||at.get(v).length===1)&&e.points.every(outside)&&supported([e],g.nodes,im)))continue
		const loose=only(es.filter(e=>!turn.includes(e.id)&&!through.includes(e.id)))
		if(!loose||!staff.every(i=>supported([g.edges[i]],g.nodes,im)))continue
		const ids=es.map(e=>e.id)
		if(r.symbols.some(t=>t.masses?.includes(m.id)||t.edges?.some(i=>ids.includes(i))))continue
		out.push({form:'mark',staff:s.staff,head:h.id,stem:s.id,mass:m.id,edges:ids,rowEdges:staff})
	}
	return out.filter(p=>!out.some(q=>q!==p&&p.edges.some(i=>q.edges.includes(i))))
}
function apply(input,p){
	const source='pen-rest-split-tip',r=input.relations
	if(p.form==='rest')return require('./pen-row-echo').apply(input,p,source)
	const prior=retire(r,{heads:[p.head],stems:[p.stem]})
	const id=1+Math.max(-1,...r.symbols.map(t=>t.id))
	r.symbols.push({id,source,kind:'semn-nedecis',staff:p.staff,edges:p.edges,masses:[p.mass],strokes:[],hypothesis:true,duration:null})
	r.signals.push({source,kind:'atribuire-ambiguă',staff:p.staff,symbol:id,heads:[],stems:[],proof:p,prior,
		readings:['dinamică','text','notă','neatribuit'],hypothesis:true})
}
module.exports={candidates,apply}
