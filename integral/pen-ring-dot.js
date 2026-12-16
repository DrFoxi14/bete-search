'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const other=(e,v)=>e.a+e.b-v
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const dot=([a,b],p)=>a*p.x+b*p.y
	const u=p=>dot(r.frame.d,p),v=p=>dot(r.frame.n,p)
	const next=i=>at.get(i)||[]
	const line=e=>only(edges.get(e.id))
	const point=p=>!!im.v[Math.round(p.x)+im.width*Math.round(p.y)]
	const faces=new Map()
	for(const f of g.faces)if(f.runs.length)for(const id of f.boundary.edges){
		if(!faces.has(id))faces.set(id,[])
		faces.get(id).push(f)
	}
	for(const h of r.heads){
		const s=r.stems.find(t=>t.id===only(h.stems)),staff=r.staves.find(t=>t.id===h.staff)
		if(!h.hollow||!s||!staff||s.beams.length||s.beamCount||!s.headPoint)continue
		if(r.signals.some(t=>t.kind.startsWith('punct')&&(t.heads?.includes(h.id)||t.stems?.includes(s.id))))continue
		const base=only(g.nodes.filter(n=>n.x===s.headPoint[0]&&n.y===s.headPoint[1]))
		if(!base)continue
		const side=(row,p)=>Math.sign(v(p)-row.a-row.b*u(p))
		const together=(p,q)=>staff.rows.every(t=>side(t,p)===side(t,q))
		const follows=(p,start)=>u(p)>start&&!r.heads.some(t=>t.staff===h.staff&&t.id!==h.id&&together(t,p)&&u(t)>start&&u(t)<=u(p))&&
			!r.barlines.some(b=>b.staves.includes(h.staff)&&b.U>start&&b.U<=u(p))
		function propose(kind,id,p,route,start=u(h)){
			if(!follows(p,start)||!point(p)||!supported(route,g.nodes,im))return
			out.push({head:h.id,stem:s.id,kind,id,x:p.x,y:p.y,edges:route.map(e=>e.id)})
		}
		for(const id of h.faces||[]){
			const f=g.faces[id]
			if(!f||!f.boundary.edges.some(k=>next(base.id).includes(g.edges[k])))continue
			for(const k of f.boundary.edges){
				const arm=g.edges[k]
				if(line(arm)==null||s.lineIds.includes(line(arm))||staff.rows.some(t=>t.lineIds.includes(line(arm))))continue
				for(const j of [arm.a,arm.b]){
					const fork=other(arm,j),ends=next(fork).filter(e=>e!==arm)
					if(ends.length!==2||ends.some(e=>line(e)!==line(arm)||next(other(e,fork)).length!==1))continue
					const rim=next(j).filter(e=>e!==arm&&f.boundary.edges.includes(e.id))
					if(rim.length!==2||!rim.some(e=>line(e)===line(arm)))continue
					if(u(g.nodes[fork])>u(g.nodes[j])&&together(h,g.nodes[fork]))
						propose('ramură',k,g.nodes[fork],[...rim,arm,...ends])
				}
			}
		}
		// Adjacent paper regions on opposite sides of an extended stroke.
		for(const e of next(base.id)){
			const pair=faces.get(e.id)?.filter(f=>next(base.id).filter(k=>f.boundary.edges.includes(k.id)).length===2)
			if(pair?.length!==2||!base.through.some(t=>t.includes(e.id))||!next(other(e,base.id)).some(t=>t!==e&&line(t)===line(e)))continue
			for(const f of pair){
				const m=g.masses[only(f.boundary.masses)],q=pair.find(t=>t!==f)
				if(!m||q.boundary.masses.length||!together(m,h)||!q.runs.some(([y,a,b])=>Math.round(h.y)===y&&a<=h.x&&h.x<=b))continue
				if(!staff.rows.every(t=>side(t,h)===side(staff.rows[0],h)))continue
				const a=g.nodes[other(e,base.id)],b=base
				const cross=p=>(u(b)-u(a))*(v(p)-v(a))-(v(b)-v(a))*(u(p)-u(a))
				if(cross(f)*cross(q)>=0)continue
				for(const z of g.masses)if(!z.nodes.length&&!z.holes&&together(m,z)&&cross(z)*cross(f)>0&&u(z)>Math.max(u(a),u(b)))
					propose('masă',z.id,z,[e,...next(base.id).filter(k=>k!==e&&f.boundary.edges.includes(k.id))],Math.max(u(a),u(b)))
			}
		}
		// A stem continuing through a row can carry two apparent heads.
		// Follow it back to the enclosed paper and the attached ink lobes.
		for(const trunk of next(base.id)){
			if(!s.lineIds.includes(line(trunk)))continue
			const j=other(trunk,base.id)
			const rows=n=>staff.rows.filter(t=>next(n).some(e=>edges.get(e.id).some(k=>t.lineIds.includes(k))))
			if(!rows(j).some(t=>rows(base.id).some(q=>q!==t)))continue
			for(const edge of next(j))for(const f of faces.get(edge.id)||[]){
				const m=g.masses[only(f.boundary.masses)]
				if(!m||!m.saddles.length||!together(f,m)||!together(f,h)||u(m)<=u(f))continue
				const end=other(edge,j)
				if(!g.nodes[end].masses.includes(m.id)||!m.nodes.some(k=>!next(k).length))continue
				const tip=m.lobes.reduce((a,b)=>u(a)>u(b)?a:b)
				if(u(tip)>u(m)&&m.saddles.some(t=>u(t)>u(m)&&u(t)<u(tip)))
					propose('lob',m.id,tip,[trunk,edge])
			}
		}
	}
	return out.filter(p=>out.every(t=>t===p||t.stem!==p.stem&&(t.kind!==p.kind||t.id!==p.id)))
}
function apply({relations:r},p){
	const h=r.heads.find(t=>t.id===p.head)
	h.duration=null
	r.signals.push({kind:p.kind==='masă'?'punct-ambiguu':p.kind==='lob'?'punct-pe-contur-ambiguu':'punct-pe-ramură-ambiguu',
		items:[{kind:p.kind,id:p.id}],heads:[p.head],stems:[p.stem],dots:1,hypothesis:true,readings:['fără punct','1 punct'],proof:p})
}
module.exports={candidates,apply}
