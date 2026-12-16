'use strict'
const {enclosed}=require('./fill-ink')
const {join}=require('./pen-fork-ink')
const {index}=require('./cross-index')
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const end=(e,i)=>e.a+e.b-i
const atPoint=(g,p)=>only(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))

// Both row contacts must belong to the same staff strand. At each
// crossing the tail has to continue independently of that strand.
function rowPair(es,v,edges,rows,staff,g){
	const levels=new Map()
	for(const e of es)for(const k of edges.get(e.id)){
		const label=rows.get(k)
		if(!label?.startsWith(staff+'/'))continue
		if(!levels.has(label))levels.set(label,new Set())
		levels.get(label).add(e)
	}
	const level=only([...levels.keys()])
	if(!level)return
	const sides=[...levels.get(level)]
	const pair=only(g.nodes[v].through.filter(t=>t.every(i=>sides.some(e=>e.id===i))))
	const chosen=pair?sides.filter(e=>pair.includes(e.id)):sides.filter(e=>edges.get(e.id).every(k=>rows.has(k)))
	if(chosen.length!==2||end(chosen[0],v)===end(chosen[1],v))return
	return {level:Number(level.split('/')[1]),sides:chosen}
}
// A paper component can be closed by a row and an open returning
// stroke. Require both the continuing stroke and the independent row.
function loopOrigin({g,at,edges,rows,free,root,s,h,im}){
	if(!h.hollow||root.masses.length)return
	const pair=only(root.through)
	if(!pair)return
	const sides=pair.map(i=>g.edges[i])
	const shaft=only(at.get(root.id).filter(e=>!pair.includes(e.id)&&edges.get(e.id).some(k=>s.lineIds.includes(k))))
	if(!shaft)return
	const line=only(edges.get(pair[0]).filter(k=>free(k)&&edges.get(pair[1]).includes(k)))
	if(line===undefined)return
	const ports=sides.map(e=>({i:end(e,root.id),e}))
	const [a,b]=ports.map(t=>t.i)
	const row=only(at.get(a).filter(e=>end(e,a)===b&&edges.get(e.id).every(k=>rows.has(k))))
	if(!row)return
	const face=only(g.faces.filter(f=>f.boundary.edges.length===pair.length+1&&
		[...pair,row.id].every(i=>f.boundary.edges.includes(i))&&enclosed(f,im)))
	if(!face)return
	const arms=[]
	for(const {i,e} of ports){
		let v=i,last=e
		const seen=new Set([root.id]),path=[]
		while(!seen.has(v)&&!g.nodes[v].masses.length){
			seen.add(v)
			const through=only(g.nodes[v].through.filter(t=>t.includes(last.id)))
			const next=through&&only(at.get(v).filter(t=>t!==last&&through.includes(t.id)&&edges.get(t.id).includes(line)))
			if(!next)break
			path.push(next)
			v=end(next,v)
			last=next
		}
		if(path.length&&g.nodes[v].degree===1&&!g.nodes[v].masses.length)arms.push({start:i,leaf:v,path})
	}
	const arm=only(arms)
	if(!arm)return
	return {ports:ports.map(t=>({i:t.i,e:row})),shaft,upper:[...sides,...arm.path],
		support:[row],runs:[],face:face.id,arm:arm.start,leaf:arm.leaf}
}
function massOrigin({g,r,at,edges,root,s,h,im,U}){
	const m=g.masses[only(root.masses)]
	if(!m||m.holes||!m.runs.some(([y,l,z])=>Math.round(h.y)===y&&l<=Math.round(h.x)&&Math.round(h.x)<=z))return
	if(r.symbols.some(t=>t.masses?.includes(m.id))||r.signals.some(t=>t.items?.some(q=>q.kind==='masă'&&q.id===m.id)))return
	const exits=m.nodes.flatMap(i=>(at.get(i)||[]).filter(e=>!m.nodes.includes(end(e,i))).map(e=>({i,e})))
	const shaft=only(exits.filter(t=>t.i===root.id&&edges.get(t.e.id).some(k=>s.lineIds.includes(k))))
	if(!shaft)return
	const ports=exits.filter(q=>q!==shaft)
	const runs=m.runs.map(([y,x,z])=>({a:root.id,b:root.id,points:[[x,y],[z,y]]}))
	const origin={ports,shaft:shaft.e,upper:[],support:ports.map(t=>t.e),runs,mass:m.id}
	if(!ports.some(t=>t.i===root.id))return origin
	const seeds=m.nodes.map(i=>g.nodes[i]).filter(n=>n.degree===0).sort((a,b)=>U(a)-U(b))
	if(seeds.length!==2||!(U(seeds[0])<U(root)&&U(root)<U(seeds[1])))return
	const pair=only(root.through.filter(t=>t.includes(shaft.e.id)))
	const back=pair&&only(at.get(root.id).filter(e=>e!==shaft.e&&pair.includes(e.id)&&m.nodes.includes(end(e,root.id))))
	if(!back||!edges.get(back.id).some(k=>s.lineIds.includes(k)))return
	const fork=join(m,...seeds,root,r.frame.n,im)
	if(!fork)return
	return {...origin,upper:[back],fork}
}
function candidates(input,im){
	const {g,r,rows,isolated,free}=index(input),{at,edges}=primitives(input.res)
	const U=n=>n.x*r.frame.d[0]+n.y*r.frame.d[1]
	const V=n=>n.x*r.frame.n[0]+n.y*r.frame.n[1]
	const out=[],claimed=new Set(r.symbols.flatMap(t=>t.edges||[]))
	for(const s of isolated){
		const h=r.heads.find(q=>q.id===only(s.heads))
		if(!h||only(h.stems)!==s.id||s.staff!==h.staff||!s.headPoint||!s.freePoint)continue
		if(r.signals.some(t=>t.heads?.includes(h.id)||t.stems?.includes(s.id)))continue
		if(r.links.accidentalHead.some(t=>t.head===h.id||t.headId===h.id)||r.links.beamStem.some(t=>t.stemId===s.id))continue
		const link=only(r.links.headStem.filter(t=>t.headId===h.id||t.stemId===s.id))
		if(link?.headId!==h.id||link.stemId!==s.id)continue
		const root=atPoint(g,s.headPoint),tip=atPoint(g,s.freePoint)
		if(!root||!tip||tip.masses.length||V(root)>=V(tip))continue
		const origin=massOrigin({g,r,at,edges,root,s,h,im,U})||loopOrigin({g,at,edges,rows,free,root,s,h,im})
		if(!origin)continue
		const {ports,shaft,support,upper,runs}=origin
		ports.sort((a,b)=>U(g.nodes[a.i])-U(g.nodes[b.i]))
		if(upper.some(e=>claimed.has(e.id)))continue
		if(ports.length!==2)continue
		const [left,right]=ports.map(t=>g.nodes[t.i])
		if(!origin.fork&&!(U(tip)<U(left)&&U(left)<U(root)&&U(root)<U(right)&&V(root)>Math.max(V(left),V(right))))continue
		if(origin.fork&&!(U(tip)<U(left)&&left===root&&U(left)<U(right)))continue
		const label=only([...new Set(ports.flatMap(t=>edges.get(t.e.id).map(k=>rows.get(k)).filter(Boolean)))])
		if(!label?.startsWith(s.staff+'/')||!ports.every(t=>edges.get(t.e.id).some(k=>rows.get(k)===label)))continue
		if(origin.face!=null&&(origin.arm!==left.id||U(g.nodes[origin.leaf])>=U(left)))continue
		const levels=[Number(label.split('/')[1])],path=[]
		const visited=new Set([root.id])
		let v=root.id,e=shaft
		while(e){
			if(claimed.has(e.id))break
			path.push(e)
			v=end(e,v)
			if(visited.has(v)||g.nodes[v].masses.length)break
			visited.add(v)
			const cross=rowPair(at.get(v).filter(t=>t!==e),v,edges,rows,s.staff,g)
			if(!cross||cross.level!==levels.at(-1)+1)break
			levels.push(cross.level)
			support.push(...cross.sides)
			if(v===tip.id){e=null;break}
			const pair=only(g.nodes[v].through.filter(t=>t.includes(e.id)))
			const next=pair&&only(at.get(v).filter(t=>t!==e&&pair.includes(t.id)))
			if(!next||cross.sides.includes(next)||!edges.get(next.id).some(k=>s.lineIds.includes(k)))break
			e=next
		}
		if(e||v!==tip.id||!origin.fork&&path.length<2)continue
		if(!supported([...path,...runs,...support,...upper],g.nodes,im))continue
		out.push({head:h.id,stem:s.id,...(origin.face==null?{mass:origin.mass}:{face:origin.face}),
			staff:s.staff,upper:upper.map(e=>e.id),lower:path.map(e=>e.id),
			...(origin.fork?{fork:origin.fork}:{}),levels,ports:ports.map(t=>t.i),support:support.map(t=>t.id).sort((a,b)=>a-b)})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.mass!=null&&p.mass===q.mass||[...p.lower,...p.upper].some(i=>q.lower.includes(i)||q.upper.includes(i)))))
}
module.exports={candidates}
