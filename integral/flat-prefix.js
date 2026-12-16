'use strict'
const {evidence}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
const ids=a=>sorted(a.map(t=>t.id))
// A returning edge contributes two incidences. Preserve it when
// contracting a mass so a loop with one arm remains distinguishable.
function branches(es,nodes){
	const degree=new Map()
	for(const e of es)for(const v of ends(e)){
		const ms=nodes[v].masses
		if(ms.length>1)return []
		const site=ms.length?-1-ms[0]:v
		degree.set(site,(degree.get(site)||0)+1)
	}
	return sorted([...degree.keys()].filter(i=>degree.get(i)>2))
}
// Staff contacts are ports. Follow branches at each port without
// walking along the row into the next symbol. Keep the original graph.
function openings(ctx,im,view,support,byContact=false,owners=null){
	const {g,r,rows}=ctx,{byId,incident,ink,valid}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const position=i=>U(g.nodes[i])
	const labels=e=>owners?owners.get(e.id).filter(i=>rows.has(i)).map(i=>rows.get(i)):
		e.lineIds.filter(i=>rows.has(i)&&ink(i).includes(e)).map(i=>rows.get(i))
	const seen=new Set(),parts=[],result=[]
	for(const n of g.nodes){
		if(seen.has(n.id))continue
		const vs=new Set([n.id]),es=new Set(),contacts=new Set(),ms=new Set()
		for(const v of vs){
			seen.add(v)
			for(const e of incident[v]){
				if(labels(e).length){contacts.add(e);continue}
				es.add(e)
				for(const j of ends(e))vs.add(j)
			}
			for(const m of g.nodes[v].masses){
				ms.add(m)
				for(const j of g.masses[m].nodes)vs.add(j)
			}
		}
		if(!es.size||!contacts.size)continue
		const tips=sorted([...vs].filter(i=>incident[i].length===1&&!g.nodes[i].masses.length))
		const left=Math.min(...[...vs].map(position)),right=Math.max(...[...vs].map(position))
		parts.push({left,right,vs,es,ms,contacts,tips,labels:[...contacts].flatMap(labels)})
	}
	const occupied=new Set(r.symbols.flatMap(t=>t.edges||[]))
	for(const clef of r.symbols.filter(t=>t.kind.startsWith('cheie-')&&t.edges?.length)){
		const staff=clef.staff,limit=Math.max(...clef.edges.flatMap(i=>ends(byId.get(i))).map(position))
		const boundary=new Set(clef.edges.flatMap(i=>ends(byId.get(i))))
		function direct(p){
			const shared=[...p.contacts].filter(e=>ends(e).some(v=>boundary.has(v)&&!p.vs.has(v)&&
				ends(e).some(w=>p.vs.has(w)&&position(w)>position(v))))
			const rows=new Set(shared.flatMap(labels))
			return p.labels.every(k=>rows.has(k))?ids(shared):[]
		}
		const xs=parts.filter(p=>p.labels.some(k=>k.startsWith(staff+'/'))&&
			(p.left>limit||byContact&&direct(p).length)).sort((a,b)=>a.left-b.left)
		const marks=[]
		for(const [i,p] of xs.entries()){
			if(xs[i+1]?.left===p.left||p.labels.some(k=>!k.startsWith(staff+'/'))||!p.tips.length)break
			if(r.barlines.some(b=>b.staves.includes(staff)&&b.U>limit&&b.U<=p.right))break
			const edges=ids([...p.es]),masses=sorted(p.ms)
			if(edges.some(id=>occupied.has(id))||r.symbols.some(t=>t.masses?.some(m=>p.ms.has(m))))break
			const forks=branches(p.es,g.nodes)
			const joints=owners?sorted([...p.vs].filter(i=>g.nodes[i].masses.length>1)):[]
			if(!forks.length&&!joints.length)break
			const runs=masses.flatMap(i=>{
				const m=g.masses[i],[a]=m.nodes
				return m.runs.map(([y,x,z])=>({a,b:a,points:[[x,y],[z,y]]}))
			})
			const paths=view?[...p.es].map(e=>view(e,g.nodes)):p.es
			if([...p.contacts].some(e=>!valid([e])))break
			if(support){
				if(!masses.every(i=>support(g.masses[i]))||!paths.every(e=>valid([e])))break
			}else if(!valid([...paths,...runs]))break
			const stems=r.stems.filter(s=>s.lineIds.some(k=>ink(k).some(e=>p.es.has(e))))
			if(stems.some(s=>s.staff!==staff||s.beams.length||s.beamCount||!s.heads.length||r.beamGroups.some(a=>a.includes(s.id))))break
			const heads=sorted(stems.flatMap(t=>t.heads)),ss=ids(stems)
			if(heads.some(id=>!r.heads.some(h=>h.id===id&&h.staff===staff&&h.stems.every(i=>ss.includes(i)))))break
			if(r.links.headStem.some(t=>heads.includes(t.headId)!==ss.includes(t.stemId)))break
			if(r.signals.some(t=>t.near?.some(i=>ss.includes(i))||
				((t.stems?.some(i=>ss.includes(i))||t.heads?.some(i=>heads.includes(i)))&&
				(t.stems?.some(i=>!ss.includes(i))||t.heads?.some(i=>!heads.includes(i))))))break
			if(r.links.accidentalHead.some(t=>heads.includes(t.head)||t.prior?.some(i=>ss.includes(i))||ss.includes(t.chord)))break
			marks.push({...(owners?{joints}:{}),...(byContact?{direct:direct(p)}:{}),edges,masses,forks,tips:p.tips,contacts:ids([...p.contacts]),rows:sorted(p.labels.map(k=>+k.split('/')[1])),
				stems:ss,heads,left:p.left,right:p.right})
		}
		result.push({staff,clef:clef.id,kind:clef.kind,marks})
	}
	return result
}
function prefixes(ctx,im){
	return require('./flat-order').fragments(openings(ctx,im))
}
module.exports={openings,prefixes,branches}
