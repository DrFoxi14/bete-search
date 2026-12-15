'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const unique=a=>[...new Set(a)]
function strips(ctx,im){
	const {g,r,rows,free,edges}=ctx
	const {incident,ink,valid,strokes}=evidence(ctx,im)
	const open=new Set(strokes.flatMap(t=>t.edges))
	const U=v=>g.nodes[v].x*r.frame.d[0]+g.nodes[v].y*r.frame.d[1]
	const V=v=>g.nodes[v].x*r.frame.n[0]+g.nodes[v].y*r.frame.n[1]
	const lane=(e,k)=>e.lineIds.some(i=>rows.get(i)===k&&ink(i).includes(e))
	const leaf=v=>incident[v].length===1&&!g.nodes[v].masses.length
	const out=[]
	// Follow the row without jumping over any junction, including
	// junctions where a separate primitive shares samples with the row.
	function next(v,k,d){
		const es=incident[v].filter(e=>e.lineIds.some(i=>rows.get(i)===k)&&(U(other(e,v))-U(v))*d>0&&valid([e]))
		if(es.length===1)return es[0]
		const through=es.filter(e=>lane(e,k))
		if(through.length===1)return through[0]
	}
	function heads(v,k){
		if(g.nodes[v].masses.length)return
		const left=next(v,k,-1),right=next(v,k,1)
		if(!left||!right)return
		const arms=incident[v].filter(e=>e!==left&&e!==right)
		if(!arms.length||!arms.every(e=>open.has(e.id)&&leaf(other(e,v))))return
		const ids=arms[0].lineIds.filter(i=>free(i)&&arms.every(e=>ink(i).includes(e)))
		if(ids.length!==1||!valid([left,right,...arms]))return
		const [head]=ids
		if(r.heads.some(h=>h.lineId===head||h.x===g.nodes[v].x&&h.y===g.nodes[v].y))return
		return {head,center:v,arms:arms.map(e=>e.id).sort((a,b)=>a-b)}
	}
	function wall(v,k,d){
		const way=[]
		for(let e=next(v,k,d);e;e=next(v,k,d)){
			way.push(e)
			v=other(e,v)
			if(incident[v].length!==2)break
		}
		if(!way.length)return
		const ids=unique(incident[v].filter(e=>!lane(e,k)).flatMap(e=>e.lineIds.filter(i=>!rows.has(i))))
		return {v,way,ids,k}
	}
	function span(a,b,k){
		const vertices=[],es=[]
		while(a!==b){
			const e=next(a,k,1)
			if(!e)return
			es.push(e)
			a=other(e,a)
			if(a!==b)vertices.push(a)
		}
		if(valid(es))return {vertices,es}
	}
	function bounds(w,k){
		const hits=[]
		for(const id of w.ids){
			const arcs=edges.get(id).filter(e=>!lane(e,w.k)&&valid([e])).map(e=>({ends:ends(e),e}))
			for(const v of unique(arcs.flatMap(a=>a.ends))){
				if(!incident[v].some(e=>lane(e,k)))continue
				const path=singlePath(arcs,w.v,v)
				if(!path||path.vertices.slice(1,-1).some(i=>incident[i].some(e=>lane(e,k))))continue
				const trail=path.route.map(t=>t.e)
				if(valid([...w.way,...trail]))hits.push({v,id,trail:trail.map(e=>e.id)})
			}
		}
		return hits
	}
	function shaft(v,k,h){
		if(g.nodes[v].masses.length)return
		const es=incident[v].filter(e=>!lane(e,k))
		if(es.length!==2||!es.every(e=>open.has(e.id))||!valid(es))return
		const ids=es[0].lineIds.filter(i=>free(i)&&es.every(e=>ink(i).includes(e)))
		if(ids.length!==1)return
		const near=es.filter(e=>(V(other(e,v))-V(v))*(V(h.center)-V(v))>0)
		if(near.length!==1)return
		const start=other(near[0],v),tip=other(es.find(e=>e!==near[0]),v)
		if([start,tip].some(i=>g.nodes[i].masses.length))return
		return {...h,line:ids[0],start,tip,cross:v,shaft:es.map(e=>e.id).sort((a,b)=>a-b)}
	}
	function partition(parts){
		const reserved=new Set(parts.flatMap(p=>[p.line,p.head]))
		if(reserved.size!==2*parts.length)return
		const lines=unique(parts.flatMap(p=>incident[p.tip].flatMap(e=>e.lineIds.filter(i=>free(i)&&!reserved.has(i)))))
		const bars=[]
		for(const line of lines){
			const es=edges.get(line)
			if(!valid(es)||!ink(line).some(e=>open.has(e.id)))continue
			const members=parts.map((p,i)=>es.some(e=>ends(e).includes(p.tip))?i:-1).filter(i=>i>=0)
			if(members.length<2||members.at(-1)-members[0]+1!==members.length)continue
			const tips=unique(es.flatMap(ends)).filter(leaf)
			bars.push({line,members,tips,edges:es.map(e=>e.id).sort((a,b)=>a-b)})
		}
		if(!bars.length)return
		for(const [i,p] of parts.entries()){
			const owners=bars.filter(b=>b.members.includes(i))
			if(owners.length>1)return
			if(owners.length)continue
			// A detached endpoint may extend an adjacent group only if
			// one unclaimed carrier terminates inside the open interval.
			const extension=bars.filter(b=>{
				if(b.tips.length!==1||b.detached!==undefined)return false
				return b.members.some(j=>Math.abs(j-i)===1&&(U(b.tips[0])-U(p.tip))*(U(b.tips[0])-U(parts[j].tip))<0)
			})
			if(extension.length!==1||!incident[p.tip].some(e=>e.lineIds.includes(p.line)&&leaf(other(e,p.tip))&&valid([e])))return
			extension[0].members.push(i)
			extension[0].members.sort((a,b)=>a-b)
			extension[0].detached=i
		}
		return bars.sort((a,b)=>a.members[0]-b.members[0])
	}
	for(const staff of r.staves)for(const edge of [0,staff.rows.length-1]){
		const k=staff.id+'/'+edge,sites=new Map()
		const all=unique(staff.rows[edge].lineIds.flatMap(i=>edges.get(i).flatMap(ends)))
		for(const v of all){
			const h=heads(v,k)
			if(h)sites.set(v,h)
		}
		for(const [v,h] of sites){
			if(sites.has(other(next(v,k,-1),v)))continue
			const series=[h]
			let stop=v
			while(sites.has(other(next(stop,k,1),stop))){
				stop=other(next(stop,k,1),stop)
				series.push(sites.get(stop))
			}
			if(series.length<2)continue
			const left=wall(v,k,-1),right=wall(stop,k,1)
			if(!left||!right)continue
			const top=span(left.v,right.v,k)
			if(!top)continue
			const choices=[]
			for(const j of staff.rows.keys()){
				if(j===edge)continue
				const row=staff.id+'/'+j
				for(const a of bounds(left,row))for(const b of bounds(right,row)){
					if(a.id===b.id||U(a.v)>=U(b.v))continue
					const band=span(a.v,b.v,row)
					if(!band||band.vertices.length!==series.length)continue
					const parts=series.map((h,i)=>shaft(band.vertices[i],row,h))
					if(parts.some(p=>!p))continue
					const bars=partition(parts)
					if(!bars)continue
					choices.push({staff:staff.id,parts,bars,walls:[a,b],rows:[top.es,band.es].map(es=>es.map(e=>e.id))})
				}
			}
			if(choices.length===1)out.push(choices[0])
		}
	}
	const lines=c=>[...c.parts.flatMap(p=>[p.head,p.line]),...c.bars.map(b=>b.line)]
	return out.filter(c=>!out.some(d=>d!==c&&lines(c).some(i=>lines(d).includes(i))))
}
module.exports={strips}
