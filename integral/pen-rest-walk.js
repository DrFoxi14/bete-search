'use strict'
const {index}=require('./cross-index')
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates(input,im){
	const {g,r,rows}=index(input),{edges,at}=primitives(input.res)
	const U=n=>n.x*r.frame.d[0]+n.y*r.frame.d[1]
	const V=n=>n.x*r.frame.n[0]+n.y*r.frame.n[1]
	const occupied=new Set(r.symbols.flatMap(o=>o.edges||[]))
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(q=>q.kind==='trăsătură').map(q=>q.id)))
	const owner=new Map(),out=[]
	for(const t of r.unexplained){
		if(t.kind!=='trăsătură'||!t.edges?.length||used.has(t.id)||t.edges.some(i=>occupied.has(i)))continue
		if(['heads','stems','beams','barlines'].some(k=>t.touches[k]?.length))continue
		for(const id of t.edges)owner.set(id,t)
	}
	const arms=v=>at.get(v)||[]
	const lines=e=>edges.get(e.id).filter(k=>!rows.has(k))
	const strand=(v,e)=>g.nodes[v].through.some(pair=>pair.includes(e.id)&&pair.every(k=>edges.get(k).some(i=>rows.has(i))))
	function shared(e,v,t){
		if(occupied.has(t.id)||!strand(v,t)||!lines(e).some(i=>lines(t).includes(i)))return false
		const w=t.a+t.b-v
		return strand(w,t)&&arms(w).filter(a=>owner.has(a.id)).length===1
	}
	for(const n of g.nodes){
		if(n.degree!==1||n.masses.length)continue
		let v=n.id,e=only(arms(v))
		const path=[],seen=new Set([v]),contacts=[],crossings=[]
		while(e&&(owner.has(e.id)||path.length)){
			path.push(e)
			v=e.a+e.b-v
			if(seen.has(v))break
			seen.add(v)
			const other=arms(v).filter(t=>t!==e)
			const free=other.filter(t=>owner.has(t.id))
			const next=free.length?only(free):only(other.filter(t=>shared(e,v,t)))
			const sides=other.filter(t=>t!==next)
			if(sides.some(t=>!edges.get(t.id).some(k=>rows.has(k))))break
			const labels=[...new Set(sides.flatMap(t=>edges.get(t.id).map(k=>rows.get(k)).filter(Boolean)))]
			if(labels.length>1)break
			if(labels.length&&contacts.at(-1)!==labels[0]){
				contacts.push(labels[0])
				crossings.push(path.length)
			}
			if(!next)break
			if(g.nodes[v].masses.length)break
			e=next
		}
		if(!path.length||seen.size!==path.length+1||!contacts.length||g.nodes[v].degree!==1)continue
		let nodes=g.nodes,mass
		if(g.nodes[v].masses.length){
			mass=g.masses.find(m=>m.id===only(g.nodes[v].masses))
			if(!mass||r.symbols.some(t=>t.masses?.includes(mass.id)))continue
			const item=only(r.unexplained.filter(t=>t.kind==='masă'&&t.id===mass.id))
			if(!item||['heads','stems','beams','barlines'].some(k=>item.touches[k]?.length))continue
			const branches=mass.nodes.flatMap(j=>arms(j).filter(q=>q!==path.at(-1)&&!mass.nodes.includes(q.a+q.b-j)))
			if(branches.length!==2||branches.some(q=>!edges.get(q.id).every(i=>rows.has(i))))continue
			const label=only([...new Set(branches.flatMap(q=>edges.get(q.id).map(i=>rows.get(i))))])
			if(!label)continue
			contacts.push(label)
			nodes=g.nodes.slice()
			nodes[v]={...nodes[v],pixels:[...nodes[v].pixels,...mass.runs.flatMap(([y,l,z])=>Array.from({length:z-l+1},(_,i)=>[l+i,y]))]}
		}
		if(contacts.length<2)continue
		const [staff,row]=contacts[0].split('/').map(Number)
		if(!contacts.every((k,i)=>k===staff+'/'+(row+i)))continue
		const sites=[...seen].map(i=>g.nodes[i])
		if(!(V(n)<V(sites.at(-1))))continue
		const turns=[],cuts=[]
		const sitesOnWalk=sites.map((_,i)=>i).filter(i=>!i||i===path.length||owner.has(path[i].id))
		for(let j=1;j<sitesOnWalk.length-1;j++){
			const i=sitesOnWalk[j]
			const a=U(sites[sitesOnWalk[j-1]]),b=U(sites[i]),c=U(sites[sitesOnWalk[j+1]])
			if(b<a&&b<c||b>a&&b>c)cuts.push(i)
			if(b<a&&b<c)turns.push(-1)
			if(b>a&&b>c)turns.push(1)
		}
		if(turns.join()!=='-1,1')continue
		if(crossings[0]>cuts[0]||V(n)>=V(sites[cuts[0]]))continue
		const parts=[path.slice(0,cuts[0]),path.slice(cuts[0],cuts[1]),path.slice(cuts[1])].map(a=>a.flatMap(lines))
		if(!parts[0].some(a=>parts[1].some(b=>b!==a&&parts[2].some(c=>c!==a&&c!==b))))continue
		const strokes=[...new Set(path.map(t=>owner.get(t.id)).filter(Boolean))]
		if(strokes.some(t=>!t.staves.includes(staff)||t.edges.some(i=>!path.includes(g.edges[i]))))continue
		if(!supported(path,nodes,im))continue
		out.push({staff,edges:path.map(e=>e.id),strokes:strokes.map(t=>t.id),contacts,sites:[...seen],first:sites[crossings[0]].id,...(mass?{mass:mass.id}:{})})
	}
	const unique=out.filter(p=>!out.some(q=>q!==p&&p.edges.some(i=>q.edges.includes(i))))
	return unique.filter(p=>{
		if(p.mass===undefined)return true
		const join=only(arms(p.first).filter(e=>edges.get(e.id).some(i=>rows.get(i)===p.contacts[0])&&
			unique.some(q=>q.mass===undefined&&q.contacts[0]===p.contacts[0]&&q.first===e.a+e.b-p.first)))
		if(!join||!supported([join],g.nodes,im))return false
		p.join=join.id
		return true
	})
}
module.exports={candidates}
function apply({relations:r},p){
	const id=1+Math.max(-1,...r.symbols.map(t=>t.id))
	r.symbols.push({id,staff:p.staff,kind:'pauză-pătrime',edges:p.edges,masses:p.mass===undefined?[]:[p.mass],strokes:p.strokes,
		hypothesis:true,duration:null,source:'pen-rest-walk'})
	r.signals.push({kind:'atribuire-ambiguă',source:'pen-rest-walk',symbol:id,heads:[],stems:[],proof:p,hypothesis:true,
		note:'Traseu cu două întoarceri între contacte succesive. Pauză sau cerneală neatribuită.'})
}
module.exports.apply=apply
