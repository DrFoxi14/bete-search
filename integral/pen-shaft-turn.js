'use strict'
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
const xy=p=>[p.x,p.y]
function candidates({relations:r,res},im){
	const g=res.graph,at=g.nodes.map(()=>[]),out=[]
	for(const e of g.edges)for(const v of [e.a,e.b])at[v].push(e)
	const used=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const occupied=new Set(r.signals.flatMap(t=>t.items||[]).filter(q=>q.kind==='trăsătură').map(q=>q.id))
	const free=r.unexplained.filter(t=>t.kind==='trăsătură'&&!t.class&&t.assignedStem==null&&t.touches&&
		!occupied.has(t.id)&&!['heads','stems','beams','barlines'].some(k=>t.touches[k]?.length)&&!t.edges.some(i=>used.has(i)))
	const ids=t=>t.edges.flatMap(i=>[g.edges[i].a,g.edges[i].b])
	const ends=t=>ids(t).filter((v,i,a)=>a.indexOf(v)===a.lastIndexOf(v))
	const leaf=v=>at[v].length===1&&!g.nodes[v].masses.length
	const through=(v,a,b)=>g.nodes[v].through.some(p=>p.includes(a.id)&&p.includes(b.id))
	const on=(e,row)=>row.lineIds.some(i=>e.lineIds.includes(i))
	for(const t of free){
		const st=r.staves.find(s=>s.id===only(t.staves||[]))
		if(!st||ends(t).length!==2||!t.touches.rows?.length)continue
		const shaft=t.edges.map(i=>g.edges[i])
		const line=only(shaft[0].lineIds.filter(k=>shaft.every(e=>e.lineIds.includes(k))&&!st.rows.some(row=>row.lineIds.includes(k))))
		if(line===undefined)continue
		for(const end of ends(t)){
			if(at[end].length!==2||g.nodes[end].masses.length)continue
			const start=ends(t).find(v=>v!==end),last=only(at[end].filter(e=>shaft.includes(e)))
			if(!last)continue
			const j=other(last,end),prior=only(at[j].filter(e=>e!==last&&shaft.includes(e)))
			if(!prior||!through(j,last,prior))continue
			const rail=only(at[j].filter(e=>!shaft.includes(e)))
			if(!rail||!st.rows.some(row=>on(rail,row)))continue
			// Follow the shaft primitive through unbranched subdivisions.
			const extension=[],body=[]
			let v=end
			while(at[v].length===2&&!g.nodes[v].masses.length){
				const e=at[v].find(e=>!shaft.includes(e)&&!extension.includes(e)&&!body.includes(e))
				if(!e||!free.some(u=>u.edges.includes(e.id)))break
				if(!body.length&&e.lineIds.includes(line))extension.push(e)
				else body.push(e)
				v=other(e,v)
			}
			if(!body.length||g.nodes[v].masses.length)continue
			const exits=at[v].filter(e=>e!==body.at(-1))
			if(!leaf(v)&&!(exits.length===2&&through(v,...exits)&&st.rows.some(row=>exits.every(e=>on(e,row)))))continue
			const flags=[]
			let mass
			if(at[start].length===1){
				mass=only(g.nodes[start].masses)
				if(mass===undefined)continue
				const m=g.masses[mass],arms=m.nodes.flatMap(i=>at[i]).filter(e=>!shaft.includes(e))
				const row=only(m.through)
				if(!row||!st.rows.some(q=>row.every(i=>on(g.edges[i],q)))||!pixels(m).every(([x,y])=>im.v[y*im.width+x]))continue
				const port=only(arms.filter(e=>!row.includes(e.id)))
				const arm=port&&only(free.filter(u=>u.edges.includes(port.id)))
				if(!arm||!arm.touches.rows.some(([s,k])=>s===st.id&&on(rail,st.rows[k])))continue
				const tip=only(ends(arm).filter(i=>!m.nodes.includes(i)))
				if(tip===undefined)continue
				const tails=at[tip].filter(e=>!arm.edges.includes(e.id))
				if(!tails.length||!tails.every(e=>leaf(other(e,tip))))continue
				flags.push(arm)
			}else{
				const branches=free.filter(u=>u!==t&&ids(u).some(i=>ids(t).includes(i))&&ends(u).some(leaf))
				for(const u of branches){
					const fork=only(ids(u).filter((v,k,a)=>a.indexOf(v)===k&&ids(t).includes(v)))
					if(fork===undefined||!u.touches.rows?.length)continue
					const arms=at[fork].filter(e=>u.edges.includes(e.id))
					if(fork===start&&arms.length===2&&through(fork,...arms)&&arms.some(e=>leaf(other(e,fork))))flags.unshift(u)
					else if(fork!==start&&arms.length===1&&at[fork].length===3&&
						through(fork,...at[fork].filter(e=>shaft.includes(e)))&&u.touches.rows.some(([s,k])=>s===st.id&&on(rail,st.rows[k])))flags.push(u)
				}
				if(flags.length!==2||!ids(flags[0]).includes(start))continue
			}
			const ink=[...shaft,...extension,...body],parts=flags.map(u=>u.edges.map(i=>g.edges[i]))
			if(![ink,...parts].every(es=>supported(es,g.nodes,im)))continue
			const points=body.flatMap(e=>e.points),head=points[Math.floor(points.length/2)]
			const shaftEnd=extension.reduce((v,e)=>other(e,v),end)
			out.push({staff:st.id,start,end:shaftEnd,line,shaft:[...shaft,...extension].map(e=>e.id),body:body.map(e=>e.id),
				head,flags:flags.map(u=>u.id),...(mass===undefined?{}:{mass}),edges:[...ink,...parts.flat()].map(e=>e.id)})
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&q.edges.some(i=>p.edges.includes(i))))
}
const next=a=>1+Math.max(-1,...a.map(t=>t.id))
function apply({relations:r,res},p){
	const shared={hypothesis:true,source:'pen-shaft-turn',staff:p.staff}
	const g=res.graph,a=g.nodes[p.start],b=g.nodes[p.end],stem=next(r.stems),head=next(r.heads)
	const pixels=p.shaft.flatMap(i=>g.edges[i].points)
	r.stems.push({...shared,id:stem,lineId:p.line,lineIds:[p.line],heads:[head],beams:[],beamCount:0,
		alternatives:[],headPoint:xy(b),freePoint:xy(a),x1:a.x,y1:a.y,x2:b.x,y2:b.y,
		inkPath:{from:p.start,to:p.end,edges:p.shaft,pixels}})
	r.heads.push({...shared,id:head,x:p.head[0],y:p.head[1],size:[0,0],hollow:false,pos:null,duration:null,stems:[stem],alternatives:[]})
	r.links.headStem.push({headId:head,stemId:stem,contact:'branch',hypothesis:true})
	// One incidence for each distinct arm. The flag level belongs to
	// that arm, in order from the free end toward the head.
	for(const [i,id] of p.flags.entries()){
		r.signals.push({...shared,kind:'steag-ambiguu',heads:[head],stems:[stem],flags:i+1,
			items:[{kind:'trăsătură',id}],proof:p})
	}
}
module.exports={candidates,apply}
