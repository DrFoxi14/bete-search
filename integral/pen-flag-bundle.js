'use strict'
const {span}=require('./bridge-path')
const {continuous}=require('./beam-sets')
const {supported,sampled}=require('./anchor-cycle')
const {primitives}=require('./pen-motifs')
const only=a=>a.length===1?a[0]:undefined

// Cut only at the shaft in a local incidence graph. A mass connects
// its incident strokes, but a staff row cannot merge two separate arms.
function branches(g,shaft,items,strokes,masses){
	const nodes=new Map(),edges=new Set(),parts=[]
	for(const item of items){
		const part=item.kind==='trăsătură'?strokes.get(item.id):item.kind==='masă'?masses.get(item.id):null
		if(!part)return
		const vertices=new Set()
		if(item.kind==='masă'){
			for(const v of part.nodes)vertices.add(v)
		}else{
			for(const i of part.edges){
				if(edges.has(i)||shaft.edges.includes(i))return
				edges.add(i)
				vertices.add(g.edges[i].a)
				vertices.add(g.edges[i].b)
			}
		}
		if(!vertices.size)return
		const p={item,vertices}
		parts.push(p)
		for(const v of vertices){
			if(!nodes.has(v))nodes.set(v,[])
			nodes.get(v).push(p)
		}
	}
	const seen=new Set(),out=[]
	for(const p of parts){
		if(seen.has(p))continue
		const group=new Set([p]),roots=new Set(),sites=new Set(),ids=[],marks=[]
		for(const q of group){
			seen.add(q)
			if(q.item.kind==='masă')marks.push(q.item.id)
			else ids.push(...strokes.get(q.item.id).edges)
			for(const v of q.vertices){
				if(shaft.sites.includes(v))roots.add(v)
				else{
					sites.add(v)
					for(const peer of nodes.get(v))group.add(peer)
				}
			}
		}
		const root=only([...roots])
		if(root===undefined||!ids.length||!sites.size||root===shaft.sites.at(-1))return
		if(ids.filter(i=>[g.edges[i].a,g.edges[i].b].includes(root)).length!==1)return
		out.push({root,sites:[...sites],edges:ids,masses:marks,items:[...group].map(q=>q.item)})
	}
	if(out.length===2)return out
}
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const masses=new Map(g.masses.map(m=>[m.id,m]))
	const strokes=new Map(r.unexplained.filter(t=>t.kind==='trăsătură').map(t=>[t.id,t]))
	const flags=r.signals.filter(t=>t.kind==='steag-ambiguu')
	const site=p=>only(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))?.id
	for(const flag of flags){
		if(flag.source!=='separat'||![1,2].includes(flag.flags)||flag.items.length<2)continue
		const s=r.stems.find(s=>s.id===only(flag.stems))
		if(!s?.freePoint||!s.headPoint||s.beams.length||s.beamCount||s.heads.length!==1)continue
		const h=r.heads.find(h=>h.id===only(flag.heads)),staff=r.staves.find(t=>t.id===s.staff)
		if(!staff||!h||s.heads[0]!==h.id||only(h.stems)!==s.id||s.staff!==h.staff)continue
		if(flags.some(q=>q!==flag&&q.stems?.includes(s.id)))continue
		if(r.signals.some(q=>q!==flag&&q.items?.some(u=>flag.items.some(t=>t.id===u.id&&t.kind===u.kind))))continue
		if(flag.items.some(i=>{
			if(i.kind!=='trăsătură')return false
			const t=strokes.get(i.id)
			return !t?.edges?.length||t.class||t.assignedStem!=null||t.touches.stems.some(k=>k!==s.id)||
				t.touches.heads.length||t.touches.beams.length||t.touches.barlines.length
		}))continue
		const tip=site(s.freePoint),base=site(s.headPoint)
		if(tip===undefined||base===undefined||tip===base)continue
		const rail=g.edges.filter(e=>edges.get(e.id).some(i=>s.lineIds.includes(i)))
		const path=span(rail,[tip,base])
		if(!path)continue
		const es=path.route.map(t=>only(t.edges))
		if(es.includes(undefined)||!supported(es,g.nodes,im))continue
		if(path.vertices[0]!==tip){
			path.vertices.reverse()
			es.reverse()
		}
		const shaft={sites:path.vertices,edges:es.map(e=>e.id)}
		const arms=branches(g,shaft,flag.items,strokes,masses)
		if(!arms||!arms.every(a=>{
			const ink=a.edges.map(k=>sampled(g.edges[k]))
			for(const id of a.masses){
				const m=masses.get(id),points=[]
				for(const [y,l,z] of m.runs)for(let x=l;x<=z;x++)points.push([x,y])
				if(!points.length||!m.nodes.length)return false
				ink.push({a:m.nodes[0],b:m.nodes[0],points})
			}
			return continuous(ink,g.nodes,im)
		}))continue
		const rowAt=v=>staff.rows.flatMap((t,i)=>at.get(v)?.some(e=>!shaft.edges.includes(e.id)&&
			!arms.some(a=>a.edges.includes(e.id))&&edges.get(e.id).some(k=>t.lineIds.includes(k)))?[i]:[])
		for(const a of arms){
			a.rows=[...new Set(a.sites.flatMap(rowAt))]
			a.leaves=a.sites.filter(v=>at.get(v)?.length===1&&!g.nodes[v].masses.length)
		}
		let mode
		if(arms[0].root!==arms[1].root){
			arms.sort((a,b)=>shaft.sites.indexOf(a.root)-shaft.sites.indexOf(b.root))
			mode='shaft-order'
		}else{
			if(arms[0].root!==tip)continue
			const rows=rowAt(tip)
			const returns=arms.filter(a=>a.rows.some(i=>rows.includes(i)))
			if(returns.length===1&&arms.every(a=>a.leaves.length)){
				if(returns[0]!==arms[0])arms.reverse()
				mode='row-return'
			}else{
				const outer=only(arms.filter(a=>a.masses.length&&a.rows.some(i=>!arms.find(b=>b!==a).rows.includes(i))))
				if(!outer||!arms.every(a=>a.rows.some(i=>outer.rows.includes(i))))continue
				if(outer!==arms[0])arms.reverse()
				mode='mass-return'
			}
		}
		out.push({stem:s.id,head:h.id,shaft,arms,mode})
	}
	return out
}
function apply({relations:r},p){
	const i=r.signals.findIndex(t=>t.kind==='steag-ambiguu'&&t.stems.includes(p.stem))
	const prior=r.signals[i],h=r.heads.find(q=>q.id===p.head)
	const replacement=p.arms.map((a,j)=>({kind:'steag-ambiguu',source:'pen-flag-bundle',stems:[p.stem],heads:[p.head],
		flags:j+1,items:a.items,hypothesis:true,proof:p,readings:['fără steag','o ramură','două ramuri'],
		...(j?{}:{prior,priorDuration:h.duration})}))
	r.signals.splice(i,1,...replacement)
	h.duration=null
	h.hypothesis=true
}
module.exports={candidates,apply}
