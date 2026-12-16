'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).map(i=>i.kind+i.id)))
	const taken=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const occupied=new Set(r.symbols.flatMap(s=>s.masses||[]))
	const owner=new Map(),arms=j=>at.get(j)||[]
	for(const u of r.unexplained){
		if(u.kind!=='trăsătură'||!u.edges?.length||used.has(u.kind+u.id)||u.edges.some(k=>taken.has(k)))continue
		if(['heads','stems','beams','barlines'].some(k=>u.touches[k]?.length))continue
		for(const id of u.edges)owner.set(id,u)
	}
	const on=(row,e)=>edges.get(e.id).some(k=>row.lineIds.includes(k))
	const through=(row,j)=>only(g.nodes[j].through.filter(pair=>pair.every(k=>g.edges[k].lineIds.some(i=>row.lineIds.includes(i)))))
	const project=([a,b],p)=>a*p.x+b*p.y
	const side=(row,p)=>project(r.frame.n,p)-row.a-row.b*project(r.frame.d,p)
	function record(staff,kind,path,extra){
		const strokes=[...new Set(path.map(e=>owner.get(e.id)))]
		if(strokes.some(t=>!t||t.edges.some(i=>!path.includes(g.edges[i]))))return
		out.push({staff:staff.id,kind,edges:path.map(e=>e.id),strokes:strokes.map(t=>t.id),...extra})
	}
	for(const staff of r.staves){
		const rows=staff.rows,mid=(rows.length-1)/2
		if(!Number.isInteger(mid)||mid<1)continue
		const row=rows[mid]
		for(const u of r.unexplained){
			if(u.kind!=='masă'||used.has(u.kind+u.id)||occupied.has(u.id)||!u.touches?.rows?.some(([i,j])=>i===staff.id&&j===mid))continue
			const m=g.masses[u.id]
			if(m.holes||!m.lobes.length)continue
			const es=[...new Set(m.nodes.flatMap(arms))]
			const exits=es.filter(e=>!m.nodes.includes(e.a)||!m.nodes.includes(e.b))
			const inside=es.filter(e=>!exits.includes(e)&&(owner.has(e.id)||!e.lineIds.some(k=>row.lineIds.includes(k))))
			if(exits.length!==2||!exits.every(e=>on(row,e))||!inside.length&&!m.saddles.length)continue
			if(!m.through.some(pair=>exits.every(e=>pair.includes(e.id)))&&
				!row.lineIds.some(k=>exits.every(e=>edges.get(e.id).includes(k))))continue
			const ports=exits.map(e=>g.nodes[m.nodes.includes(e.a)?e.a:e.b])
			if(ports[0]===ports[1]||!m.lobes.every(p=>ports.every(q=>side(row,p)<side(row,q))&&side(rows[mid-1],p)>0))continue
			if(!pixels(m).every(([x,y])=>im.v[y*im.width+x])||!inside.every(e=>supported([e],g.nodes,im)))continue
			record(staff,'pauză-doime',inside,{mass:m.id})
		}
		for(const [id] of owner){
			const first=g.edges[id]
			for(const start of [first.a,first.b]){
				if(arms(start).length!==1||g.nodes[start].masses.length)continue
				const a=other(first,start),pair=through(rows[mid-1],a)
				if(!pair||arms(a).length!==3||pair.includes(id))continue
				for(const k of pair){
					const link=g.edges[k],b=other(link,a),across=through(rows[mid-1],b)
					if(!across?.includes(k)||arms(b).length!==3||!edges.get(id).some(i=>edges.get(k).includes(i)))continue
					const entry=only(arms(b).filter(e=>!across.includes(e.id)))
					if(!entry||!owner.has(entry.id))continue
					const fork=other(entry,b)
					if(arms(fork).length!==3||g.nodes[fork].masses.length)continue
					const leaf=only(arms(fork).filter(e=>e!==entry&&arms(other(e,fork)).length===1))
					if(!leaf)continue
					const path=[first,entry,leaf],seen=new Set([start,a,b,fork,other(leaf,fork)])
					let level=mid,j=fork,next=only(arms(fork).filter(e=>!path.includes(e)))
					while(next&&owner.has(next.id)){
						j=other(next,j)
						if(seen.has(j)||g.nodes[j].masses.length)break
						seen.add(j)
						path.push(next)
						const pass=through(rows[level],j)
						if(pass?.includes(next.id))break
						const rest=arms(j).filter(e=>e!==next&&!pass?.includes(e.id))
						if(pass&&level===mid+1&&!rest.length){
							if(supported([link,...path],g.nodes,im))record(staff,'pauză-pătrime',path,{link:k})
							break
						}
						if(pass&&++level>mid+1)break
						next=only(rest)
					}
				}
			}
		}
	}
	return out.filter(p=>out.every(t=>t===p||!t.edges.some(k=>p.edges.includes(k))))
}
function apply({relations:r},p){
	const id=1+Math.max(-1,...r.symbols.map(t=>t.id))
	r.symbols.push({id,staff:p.staff,kind:p.kind,edges:p.edges,masses:p.mass===undefined?[]:[p.mass],
		strokes:p.strokes,hypothesis:true,duration:null,source:'pen-rest-row'})
	r.signals.push({kind:'atribuire-ambiguă',source:'pen-rest-row',symbol:id,heads:[],stems:[],proof:p,hypothesis:true})
}
module.exports={candidates,apply}
