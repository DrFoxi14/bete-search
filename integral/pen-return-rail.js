'use strict'
const {supported}=require('./anchor-cycle')
const {enclosed}=require('./fill-ink')
const {pixels}=require('./gap-mass')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
function candidates({relations:r,res},im){
	const g=res.graph,at=g.nodes.map(()=>[]),out=[]
	for(const e of g.edges)for(const v of [e.a,e.b])at[v].push(e)
	const free=t=>t.touches&&!['heads','stems','beams','barlines'].some(k=>t.touches[k]?.length)&&
		!r.signals.some(s=>s.items?.some(q=>q.kind===t.kind&&q.id===t.id))
	const busy=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&!t.class&&t.assignedStem==null&&free(t)&&!t.edges.some(i=>busy.has(i)))
	const ids=t=>t.edges.flatMap(i=>[g.edges[i].a,g.edges[i].b])
	const ends=t=>ids(t).filter((v,i,a)=>a.indexOf(v)===a.lastIndexOf(v))
	const leaf=v=>at[v].length===1&&!g.nodes[v].masses.length
	const through=(v,a,b)=>g.nodes[v].through.some(p=>p.includes(a.id)&&p.includes(b.id))
	const on=(e,row)=>row.lineIds.some(i=>e.lineIds.includes(i))
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	for(const t of strokes){
		const staff=only(t.staves||[]),st=r.staves.find(s=>s.id===staff)
		if(!st||ends(t).length!==2)continue
		const shaft=t.edges.map(i=>g.edges[i])
		const line=only(shaft[0].lineIds.filter(k=>shaft.every(e=>e.lineIds.includes(k))&&!st.rows.some(row=>row.lineIds.includes(k))))
		if(line===undefined)continue
		for(const fork of ends(t)){
			if(at[fork].length!==3||g.nodes[fork].masses.length)continue
			const arm=only(strokes.filter(u=>u!==t&&ids(u).includes(fork)&&ends(u).some(leaf)&&ends(u).length===2))
			if(!arm)continue
			const flag=arm.edges.map(i=>g.edges[i]),pair=at[fork].filter(e=>flag.includes(e))
			if(pair.length!==2||!through(fork,...pair))continue
			const tip=only(pair.filter(e=>leaf(other(e,fork))))
			if(!tip)continue
			const outer=pair.find(e=>e!==tip),inner=only(at[fork].filter(e=>shaft.includes(e)))
			if(!inner)continue
			const a=other(inner,fork),b=other(outer,fork)
			const railsAt=v=>{
				const branch=only(at[v].filter(e=>!flag.includes(e)&&!shaft.includes(e)))
				if(!branch)return []
				const path=[branch]
				let i=other(branch,v)
				while(at[i].length===2){
					const next=at[i].find(e=>!path.includes(e))
					if(!next)break
					path.push(next)
					i=other(next,i)
				}
				return path
			}
			const paths=[railsAt(a),railsAt(b)]
			const border=only(st.rows.filter(row=>paths.every(path=>path.some(e=>on(e,row)))))
			if(!border||a===b||!paths.every(path=>supported(path,g.nodes,im)))continue
			const start=ends(t).find(v=>v!==fork),body=only(shaft.filter(e=>e.a===start||e.b===start))
			const rails=at[start].filter(e=>e!==body)
			if(!body||rails.length!==2||!through(start,...rails))continue
			const end=other(body,start),across=at[end].filter(e=>!shaft.includes(e))
			if(across.length!==2||!through(end,...across))continue
			const rowAt=es=>st.rows.findIndex(row=>es.every(e=>on(e,row)))
			const j=rowAt(rails),k=rowAt(across)
			if(j<0||k<0||Math.abs(j-k)!==1||(k-j)*(st.rows.indexOf(border)-k)<=0)continue
			const edges=[...shaft,...flag]
			if(!supported(edges,g.nodes,im))continue
			const [x,y]=body.points[Math.floor(body.points.length/2)]
			out.push({staff,line,fork,start,end,ports:paths.map(path=>path.map(e=>e.id)),head:[x,y],shaft:t.edges.filter(i=>i!==body.id),body:body.id,flag:arm.id,edges:edges.map(e=>e.id)})
		}
	}
	for(const t of r.unexplained){
		if(t.kind!=='masă'||!free(t)||r.symbols.some(s=>s.masses?.includes(t.id)))continue
		const contact=only(t.touches.rows||[])
		if(!contact)continue
		const [staff,j]=contact,st=r.staves.find(s=>s.id===staff),m=g.masses[t.id]
		if(!st||j!==(st.rows.length-1)/2||!m.lobes.length)continue
		// A paper pocket triggers this review only. The type and value
		// of the mark remain open, including a non-event interpretation.
		if(!m.faces.length||!m.faces.every(i=>enclosed(g.faces[i],im)))continue
		const row=st.rows[j],exits=[...new Set(m.nodes.flatMap(v=>at[v]))]
		if(exits.length!==2||!exits.every(e=>on(e,row))||!m.through.some(p=>exits.every(e=>p.includes(e.id))))continue
		const ports=exits.map(e=>g.nodes[m.nodes.includes(e.a)?e.a:e.b])
		if((U(ports[0])-U(m))*(U(ports[1])-U(m))>=0)continue
		if(!m.lobes.every(p=>V(p)<row.a+row.b*U(p)&&V(p)>st.rows[j-1].a+st.rows[j-1].b*U(p)))continue
		if(!pixels(m).every(([x,y])=>im.v[y*im.width+x])||!exits.every(e=>supported([e],g.nodes,im)))continue
		out.push({staff,mass:t.id,faces:m.faces.slice(),edges:exits.map(e=>e.id)})
	}
	return out.filter(p=>!out.some(q=>p!==q&&q.edges.some(i=>p.edges.includes(i))))
}
const next=a=>1+Math.max(-1,...a.map(t=>t.id))
function apply({relations:r,res},p){
	const shared={hypothesis:true,source:'pen-return-rail',staff:p.staff}
	if(p.mass!==undefined){
		const id=next(r.symbols)
		r.symbols.push({...shared,id,kind:'pauză-ambiguă',duration:null,edges:[],masses:[p.mass],strokes:[]})
		r.signals.push({...shared,kind:'atribuire-ambiguă',heads:[],stems:[],symbol:id,proof:p})
		return
	}
	const g=res.graph,a=g.nodes[p.fork],b=g.nodes[p.end],stem=next(r.stems),head=next(r.heads)
	const pixels=p.shaft.flatMap(i=>g.edges[i].points)
	r.stems.push({...shared,id:stem,lineId:p.line,lineIds:[p.line],heads:[head],beams:[],beamCount:0,
		alternatives:[],headPoint:[b.x,b.y],freePoint:[a.x,a.y],x1:b.x,y1:b.y,x2:a.x,y2:a.y,
		inkPath:{from:p.end,to:p.fork,edges:p.shaft,pixels}})
	r.heads.push({...shared,id:head,x:p.head[0],y:p.head[1],size:[0,0],hollow:false,pos:null,duration:null,stems:[stem],alternatives:[]})
	r.links.headStem.push({headId:head,stemId:stem,contact:'branch',hypothesis:true})
	r.signals.push({...shared,kind:'steag-ambiguu',heads:[head],stems:[stem],flags:1,items:[{kind:'trăsătură',id:p.flag}],proof:p})
}
module.exports={candidates,apply}
