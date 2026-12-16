'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {beamPath}=require('./pen-beam-path')
const only=a=>a.length===1?a[0]:undefined
const pixels=m=>m.runs.flatMap(([y,l,z])=>Array.from({length:z-l+1},(_,i)=>[l+i,y]))
const xy=n=>[n.x,n.y]
const equal=(a,b)=>a[0]===b[0]&&a[1]===b[1]
const inside=(m,[x,y])=>m.runs.some(([j,l,h])=>Math.round(y)===j&&l<=Math.round(x)&&Math.round(x)<=h)
function walk(g,ids,start){
	const seen=new Set([start])
	let v=start
	for(const k of ids){
		const e=g.edges[k]
		if(e.a!==v&&e.b!==v)return
		v=e.a+e.b-v
		if(seen.has(v))return
		seen.add(v)
	}
	return v
}
function candidates({res,relations:r},im){
	const g=res.graph,{edges}=primitives(res),options=[]
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(q=>q.lineIds)))
	const claimed=new Set([...rows,...r.stems.flatMap(s=>s.lineIds),...r.beams.flatMap(b=>b.lineIds)])
	const owner=ids=>only(edges.get(ids[0]).filter(k=>!claimed.has(k)&&ids.every(id=>edges.get(id).includes(k))))
	const strokes=r.unexplained.filter(u=>u.kind==='trăsătură'&&u.edges?.length)
	const open=[...(r.detachedRuns||[]),...(r.openFlagRuns||[])]
	const stems=r.stems.filter(s=>s.heads.length&&s.freePoint&&s.headPoint&&!s.beams.length&&!s.beamCount&&
		!r.openBeamContacts?.some(t=>t.contacts.some(q=>q.stem===s.id))&&
		!open.some(t=>t.stems.includes(s.id)))
	for(const b of strokes){
		const contact=only(b.stemContacts||[])
		if(contact?.at!=='liber'||b.touches.heads.length)continue
		const base=stems.find(t=>t.id===contact.stem)
		if(!base)continue
		const tip=only(g.nodes.filter(n=>equal(xy(n),base.freePoint)))
		if(!tip)continue
		const beam=owner(b.edges)
		if(beam===undefined)continue
		const path=[b.edges,[...b.edges].reverse()].find(ids=>walk(g,ids,tip.id)!==undefined)
		if(!path)continue
		const corner=walk(g,path,tip.id)
		if(g.nodes[corner].degree!==2||g.nodes[corner].masses.length)continue
		for(const a of strokes.filter(t=>b.touches.strokes.includes(t.id)&&t!==b)){
			const head=only(a.touches.heads)
			if(head===undefined||a.touches.stems.length||!a.touches.strokes.includes(b.id))continue
			const chord=only(stems.filter(t=>t.staff===base.staff&&t.heads.includes(head)&&t.heads.length>1))
			if(!chord||chord===base)continue
			const extension=owner(a.edges)
			if(extension===undefined||extension===beam)continue
			const shaft=[a.edges,[...a.edges].reverse()].find(ids=>walk(g,ids,corner)!==undefined)
			if(!shaft||walk(g,[...path,...shaft],tip.id)===undefined)continue
			const end=walk(g,shaft,corner)
			const mass=only(g.masses.filter(m=>m.nodes.includes(end)&&inside(m,chord.freePoint)&&inside(m,xy(r.heads.find(h=>h.id===head)))))
			if(!mass)continue
			const pivot=only(mass.nodes.filter(i=>equal(xy(g.nodes[i]),chord.headPoint)))
			const sibling=only(r.heads.filter(h=>h.id!==head&&chord.heads.includes(h.id)))
			if(pivot===undefined||!sibling)continue
			const top=only(g.masses.filter(m=>m!==mass&&m.nodes.includes(pivot)&&inside(m,xy(sibling))))
			if(!top)continue
			const bridge=only(g.nodes[pivot].through.filter(pair=>{
				const arms=pair.map(k=>g.edges[k])
				return arms.every(e=>[e.a,e.b].includes(pivot)&&e.a!==e.b)&&
					arms.some(e=>top.nodes.includes(e.a+e.b-pivot)&&chord.lineIds.some(k=>e.lineIds.includes(k)))&&
					arms.some(e=>mass.nodes.includes(e.a+e.b-pivot))
			}))
			if(!bridge)continue
			const joint=only(g.edges.filter(e=>[e.a,e.b].includes(tip.id)&&base.lineIds.some(k=>edges.get(e.id).includes(k))))
			if(!joint)continue
			const nodes=g.nodes.slice()
			const upper=g.edges[bridge.find(k=>top.nodes.includes(g.edges[k].a+g.edges[k].b-pivot))]
			const start=upper.a+upper.b-pivot
			nodes[start]={...nodes[start],pixels:[...nodes[start].pixels,...pixels(top)]}
			nodes[end]={...nodes[end],pixels:[...nodes[end].pixels,...pixels(mass)]}
			const all=[joint,...[...path,...shaft,...bridge].map(i=>g.edges[i])]
			if(!supported(all,nodes,im))continue
			options.push({stems:[base.id,chord.id],beam,extension,corner,tip:tip.id,head,mass:mass.id,top:top.id,pivot,bridge,shaft,path,joint:joint.id})
		}
	}
	return options.filter(p=>!options.some(q=>q!==p&&(p.stems.some(i=>q.stems.includes(i))||[p.beam,p.extension].some(k=>[q.beam,q.extension].includes(k)))))
}
module.exports={candidates}
function apply({res,relations:r},p){
	const id=Math.max(-1,...r.beams.map(t=>t.id))+1
	const ss=p.stems.map(i=>r.stems.find(s=>s.id===i)),chord=ss[1]
	const heads=r.heads.filter(h=>h.stems.some(i=>p.stems.includes(i)))
	const prior=structuredClone({stems:ss,heads})
	const point=xy(res.graph.nodes[p.corner])
	if(equal(chord.freePoint,[chord.x1,chord.y1])){
		;[chord.x1,chord.y1]=point
	}else{
		if(!equal(chord.freePoint,[chord.x2,chord.y2]))throw Error('Missing shaft endpoint')
		;[chord.x2,chord.y2]=point
	}
	chord.lineIds=[...chord.lineIds,p.extension]
	chord.freePoint=point
	for(const k of ['length','vTop','vBottom','u','dir'])delete chord[k]
	r.beams.push(beamPath(res,id,[...p.stems],p.path,[p.beam]))
	r.beamGroups.push([...p.stems])
	for(const s of ss){
		s.alternatives=[...(s.alternatives||[]),{source:'pen-chord-corner',beamCount:s.beamCount}]
		Object.assign(s,{hypothesis:true,beams:[id],beamCount:1})
		r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true,contact:'joint'})
	}
	for(const h of heads)h.duration=null
	r.signals.push({kind:'grindă-ambiguă',source:'pen-chord-corner',proof:p,beam:id,stems:p.stems,heads:heads.map(h=>h.id),prior,hypothesis:true})
}
module.exports.apply=apply
