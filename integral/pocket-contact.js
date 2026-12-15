'use strict'
const {supported}=require('./anchor-cycle')
const at=(n,p)=>p&&n.x===p[0]&&n.y===p[1]
function contacts({r,g,isolated,edges,free},im){
	const out=[]
	for(const s of isolated){
		if(s.heads.length!==1||!s.headPoint||!s.freePoint)continue
		const h=r.heads.find(h=>h.id===s.heads[0])
		if(h.stems.length!==1)continue
		const mass=g.masses.find(m=>m.x===h.x&&m.y===h.y)
		if(!mass||!mass.nodes.some(i=>at(g.nodes[i],s.headPoint)))continue
		for(const f of g.faces.filter(f=>f.boundary.masses.includes(mass.id))){
			const rim=g.edges.filter(e=>f.boundary.edges.includes(e.id))
			for(const t of isolated){
				if(t===s||t.staff!==s.staff||!t.freePoint||!t.heads.length)continue
				const joint=rim.flatMap(e=>[e.a,e.b]).find(i=>at(g.nodes[i],t.freePoint))
				if(joint===undefined||mass.nodes.includes(joint))continue
				if(!t.lineIds.some(i=>edges.get(i).some(e=>e.a===joint||e.b===joint)))continue
				const arms=rim.filter(e=>(e.a===joint&&mass.nodes.includes(e.b)||e.b===joint&&mass.nodes.includes(e.a))&&e.lineIds.some(free))
				if(new Set(arms.map(e=>e.a===joint?e.b:e.a)).size<2||!supported(arms,g.nodes,im))continue
				out.push({stem:s.id,head:h.id,peer:t.id,mass:mass.id,face:f.id,joint,arms:arms.map(e=>e.id).sort((a,b)=>a-b)})
			}
		}
	}
	return out
}
module.exports={contacts}

// A separate terminal primitive must share the final edge of the
// composite stroke. Refuse cycles and disconnected shaft fragments.
function reversals(ctx,im){
	const {g,r,edges}=ctx
	const all=contacts(ctx,im),out=[]
	for(const c of all){
		if(all.some(t=>t!==c&&[t.peer,t.stem].some(i=>i===c.stem||i===c.peer)))continue
		const s=r.stems.find(s=>s.id===c.stem)
		if(s.lineIds.length!==2||r.links.accidentalHead.some(a=>a.head===c.head))continue
		if(r.stems.some(t=>t!==s&&t.lineIds.some(i=>s.lineIds.includes(i))))continue
		const shaft=edges.get(s.lineId)
		const witness=s.lineIds.find(i=>i!==s.lineId),terminal=edges.get(witness)
		if(terminal.length!==1||!shaft.includes(terminal[0]))continue
		const [end]=terminal
		const tips=[end.a,end.b].filter(i=>at(g.nodes[i],s.freePoint))
		if(tips.length!==1)continue
		const tip=tips[0],root=end.a===tip?end.b:end.a
		if(shaft.some(e=>e!==end&&(e.a===tip||e.b===tip)))continue
		const parent=new Map([[root,null]])
		for(const v of parent.keys()){
			for(const e of shaft){
				if(e===end||e.a!==v&&e.b!==v)continue
				const u=e.a===v?e.b:e.a
				if(!parent.has(u))parent.set(u,{v,e})
			}
		}
		if(parent.size!==shaft.length)continue
		const starts=[...parent.keys()].filter(i=>at(g.nodes[i],s.headPoint))
		if(starts.length!==1||starts[0]===root)continue
		const route=[]
		for(let i=starts[0];i!==root;i=parent.get(i).v)route.push(parent.get(i).e)
		if(!supported([...route,end],g.nodes,im))continue
		const signals=r.signals.filter(t=>t.heads?.includes(c.head)||t.stems?.includes(c.stem))
		if(signals.some(t=>t.kind!=='umplere-ambiguă'||t.heads?.length!==1||t.stems?.length!==1||!t.faces?.includes(c.face)))continue
		out.push({...c,witness,line:s.lineId,root,tip,start:starts[0],end:end.id,route:route.map(e=>e.id)})
	}
	return out
}
module.exports.reversals=reversals

// Both paths must already join every free end of the open bridge.
// Only extend incidence where a primitive is also witnessed inside
// the shared mass. The other boundary contact remains unresolved.
function bridges(ctx,im){
	const {g,r,edges,free,isolated}=ctx
	const out=[]
	for(const c of reversals(ctx,im)){
		const open=r.signals.filter(a=>a.kind==='punte-deschisă'&&a.near?.includes(c.stem))
		if(open.length!==1||open[0].near.length!==1||!open[0].stems.includes(c.peer))continue
		const peers=open[0].stems.map(i=>isolated.find(s=>s.id===i))
		if(peers.length<2||!peers.every(s=>s?.freePoint&&s.heads.length&&s.staff===peers[0].staff))continue
		const mass=g.masses.find(m=>m.id===c.mass)
		const pixels=mass.runs.flatMap(([y,a,b])=>Array.from({length:b-a+1},(_,i)=>[a+i,y]))
		const nodes=g.nodes.slice()
		nodes[c.start]={...nodes[c.start],pixels:[...nodes[c.start].pixels,...pixels]}
		const first=g.edges.find(e=>e.id===c.route[0])
		const arms=g.edges.filter(e=>c.arms.includes(e.id))
		if(arms.length!==2||!arms.every(e=>e.lineIds.length===1&&free(e.lineIds[0])))continue
		const bars=[]
		for(const arm of arms){
			const line=arm.lineIds[0],es=edges.get(line)
			const interior=es.filter(e=>mass.nodes.includes(e.a)&&mass.nodes.includes(e.b))
			const main=es.filter(e=>!interior.includes(e))
			const touches=s=>main.some(e=>[e.a,e.b].some(i=>at(g.nodes[i],s.freePoint)))
			const joins=s=>touches(s)||arms.some(a=>a!==arm&&edges.get(a.lineIds[0]).some(e=>
				e.lineIds.some(i=>s.lineIds.includes(i))&&[e.a,e.b].some(i=>at(g.nodes[i],s.freePoint))&&
				main.some(m=>[m.a,m.b].includes(e.a)||[m.a,m.b].includes(e.b))))
			if(!peers.every(joins)||r.stems.some(s=>!peers.includes(s)&&joins(s)))continue
			if(!supported(main,g.nodes,im)||!supported([...es,first],nodes,im))continue
			bars.push({line,interior:interior.map(e=>e.id).sort((a,b)=>a-b),stems:peers.map(s=>s.id)})
		}
		if(bars.length!==2||bars[0].line===bars[1].line||bars.filter(b=>b.interior.length).length!==1)continue
		bars.find(b=>b.interior.length).stems.push(c.stem)
		out.push({...c,bars:bars.sort((a,b)=>a.line-b.line)})
	}
	return out.filter(c=>!out.some(t=>t!==c&&t.bars.some(b=>c.bars.some(a=>a.line===b.line||a.stems.some(i=>b.stems.includes(i))))))
}
module.exports.bridges=bridges
