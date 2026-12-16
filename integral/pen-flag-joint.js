'use strict'
const {span}=require('./bridge-path')
const {supported}=require('./anchor-cycle')
const {primitives}=require('./pen-motifs')
const {retire}=require('./pen-competing')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,out=[]
	const nodes=new Map()
	for(const n of g.nodes){
		const key=[n.x,n.y].join()
		nodes.set(key,nodes.has(key)?undefined:n.id)
	}
	const tips=new Map(),bases=new Map()
	function add(map,key,s){
		if(key===undefined)return
		if(!map.has(key))map.set(key,[])
		map.get(key).push(s)
	}
	const site=p=>nodes.get(p.join())
	for(const s of r.stems){
		if(!s.freePoint||!s.headPoint||s.beams.length||s.beamCount||!s.lineIds.length||s.heads.length!==1)continue
		const h=r.heads.find(q=>q.id===s.heads[0])
		if(!h||only(h.stems)!==s.id||h.staff!==s.staff)continue
		const l=only(r.links.headStem.filter(t=>t.stemId===s.id||t.headId===h.id))
		if(l?.headId!==h.id||l.stemId!==s.id)continue
		if(r.beams.some(q=>q.stems.includes(s.id))||r.beamGroups.some(a=>a.includes(s.id)))continue
		add(tips,site(s.freePoint),s)
		add(bases,site(s.headPoint),s)
	}
	let index
	function path(s){
		index??=primitives(res)
		const rail=g.edges.filter(e=>index.edges.get(e.id).some(i=>s.lineIds.includes(i)))
		const ends=[site(s.headPoint),site(s.freePoint)]
		if(ends.includes(undefined)||ends[0]===ends[1])return
		const chain=span(rail,ends)
		if(!chain)return
		const es=chain.route.map(t=>only(t.edges))
		if(es.includes(undefined)||!supported(es,g.nodes,im))return
		return {edges:es.map(e=>e.id),sites:chain.vertices}
	}
	for(const m of g.masses){
		const owner=only(m.nodes.flatMap(v=>tips.get(v)||[]))
		const branch=only(m.nodes.flatMap(v=>bases.get(v)||[]))
		if(!owner||!branch||owner===branch||branch.staff!==owner.staff)continue
		if(owner.lineIds.some(i=>branch.lineIds.includes(i))||site(owner.freePoint)===site(branch.headPoint))continue
		if(m.nodes.includes(site(owner.headPoint))||m.nodes.includes(site(branch.freePoint)))continue
		const stem=owner.id,head=owner.heads[0],other=branch.id,inner=branch.heads[0]
		if(Object.entries(r.links).some(([k,a])=>k!=='headStem'&&Array.isArray(a)&&a.some(q=>q.headId===inner||q.stemId===other)))continue
		const affected=r.signals.filter(t=>t.stems?.includes(other)||t.heads?.includes(inner))
		const shared=affected.filter(t=>t.stems?.some(i=>i!==other))
		if(affected.some(t=>t.heads?.some(i=>i!==inner)||t.items?.length))continue
		if(shared.some(t=>t.kind!=='grindă-ambiguă'||t.heads?.length||t.stems.includes(stem)))continue
		const peers=[...new Set(shared.flatMap(t=>t.stems.filter(i=>i!==other)))]
		if(peers.some(i=>!r.stems.some(s=>s.id===i&&s.staff===owner.staff)))continue
		if(r.detachedRuns?.some(t=>t.stems.includes(other))||r.openBeamContacts?.some(t=>t.contacts?.some(c=>c.stem===other)))continue
		if(!m.runs.length||!m.runs.every(([y,a,b])=>{
			for(let x=a;x<=b;x++)if(!im.v[y*im.width+x])return false
			return true
		}))continue
		const shaft=path(owner),arm=path(branch)
		if(!shaft||!arm||arm.sites.some(i=>shaft.sites.includes(i)))continue
		if(r.symbols.some(q=>q.edges?.some(i=>arm.edges.includes(i)))||r.unexplained.some(q=>q.edges?.some(i=>arm.edges.includes(i))))continue
		const flags=r.signals.filter(t=>t.kind==='steag-ambiguu'&&(t.stems?.includes(stem)||t.heads?.includes(head)))
		let interior
		if(flags.length){
			const flag=only(flags)
			if(flag?.flags!==1||only(flag.stems)!==stem||only(flag.heads)!==head)continue
			const item=only(flag.items)
			const stroke=item&&r.unexplained.find(q=>q.kind===item.kind&&q.id===item.id)
			if(!stroke?.edges?.length)continue
			const es=stroke.edges.map(k=>g.edges[k])
			if(!supported(es,g.nodes,im)||es.some(e=>shaft.edges.includes(e.id)||arm.edges.includes(e.id)))continue
			interior=only(shaft.sites.slice(1,-1).filter(v=>es.some(e=>e.a===v||e.b===v)))
			if(interior===undefined||m.nodes.includes(interior))continue
		}
		out.push({stem,head,other,inner,peers,staff:owner.staff,mass:m.id,shaft,arm,...(interior===undefined?{}:{interior})})
	}
	return out.filter(p=>!out.some(q=>q!==p&&[p.stem,p.other].some(i=>i===q.stem||i===q.other||q.peers.includes(i))))
}
function apply({relations:r},p,source='pen-flag-joint'){
	const prior=retire(r,{stems:[p.other],heads:[p.inner]})
	const h=r.heads.find(q=>q.id===p.head)
	prior.ownerHead=structuredClone(h)
	h.duration=null
	h.hypothesis=true
	const kind='trăsătură',id=1+Math.max(-1,...r.unexplained.map(q=>q.id))
	r.unexplained.push({id,kind,source,edges:p.arm.edges,staves:[p.staff],lineIds:prior.stems[0].lineIds,
		touches:{stems:[p.stem],heads:[],barlines:[],rows:[],masses:p.mass===undefined?[]:[p.mass],beams:[],strokes:[]},hypothesis:true})
	if(p.interior!==undefined){
		const flag=r.signals.find(t=>t.kind==='steag-ambiguu'&&t.stems.includes(p.stem))
		prior.interior=structuredClone(flag)
		flag.priorLevel=flag.flags
		flag.flags=2
		flag.hypothesis=true
		flag.readings=['fără steag','o ramură','două ramuri']
	}
	r.signals.push({kind:'steag-ambiguu',source,flags:1,items:[{kind,id}],heads:[p.head],stems:[p.stem],
		proof:p,prior,hypothesis:true,readings:['notă distinctă','ramură de steag','urmă neatribuită']})
}
module.exports={candidates,apply}
