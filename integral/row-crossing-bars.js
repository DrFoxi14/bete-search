'use strict'
const {evidence}=require('./beam-lanes')
const {span}=require('./bridge-path')
const {portSupport}=require('./ink-ports')
const ends=e=>[e.a,e.b]
const unique=a=>[...new Set(a)]
const sorted=a=>unique(a).sort((a,b)=>a-b)
const at=(n,p)=>p&&n.x===p[0]&&n.y===p[1]
function hooks(ctx,im){
	const {g,r,edges,rows}=ctx,{valid,incident}=evidence(ctx,im)
	const labels=e=>unique(e.lineIds.map(i=>rows.get(i)).filter(Boolean))
	const out=[]
	let supported
	for(const s of r.stems){
		if(s.lineIds.length!==1||s.heads.length>1)continue
		const [line]=s.lineIds
		if(rows.has(line)||[...r.barlines,...r.beams,...r.stems.filter(q=>q!==s)].some(q=>q.lineIds.includes(line)))continue
		if(r.symbols.some(t=>t.lineIds?.includes(line))||r.signals.some(t=>t.reservedLines?.includes(line)))continue
		const es=edges.get(line),nodes=sorted(es.flatMap(ends))
		const tips=[s.headPoint,s.freePoint].map(p=>nodes.find(v=>at(g.nodes[v],p)))
		if(tips.includes(undefined)||tips[0]===tips[1])continue
		const path=span(es,tips)
		if(!path)continue
		const route=path.route.flatMap(a=>a.edges)
		if(!valid(route)||r.symbols.some(t=>t.edges?.some(i=>route.some(e=>e.id===i))))continue
		const head=r.heads.find(h=>h.id===s.heads[0])
		if(head&&(head.hollow!==false||head.stems.length!==1||head.stems[0]!==s.id))continue
		const signals=r.signals.filter(t=>t.stems?.includes(s.id)||head&&t.heads?.includes(head.id))
		if(signals.some(t=>t.kind==='steag-ambiguu'||t.kind==='punct-ambiguu'))continue
		const marks=[],fork=[]
		// If a shaft ends at a crossing, its own primitive may continue
		// to the opposite outer row. Require the two arms there as well.
		if(g.nodes[tips[0]].masses.length){
			const extra=es.filter(e=>ends(e).includes(tips[1])&&!route.includes(e)).filter(e=>{
				const v=e.a+e.b-tips[1],sides=incident[v].filter(t=>t!==e)
				return !path.vertices.includes(v)&&sides.length===2&&sides.every(t=>labels(t).some(k=>labels(e).includes(k)))&&valid([e])
			})
			if(extra.length===1){
				const [e]=extra,v=e.a+e.b-tips[1]
				route.push(e)
				if(path.vertices[0]===tips[1])path.vertices.unshift(v)
				else path.vertices.push(v)
				tips[1]=v
			}
		}
		let mass,conflict=false
		for(const v of path.vertices){
			let side=unique(incident[v].filter(e=>!route.includes(e)&&e.a!==e.b))
			if(g.nodes[v].masses.length){
				if(!head||v!==tips[0]||g.nodes[v].masses.length!==1||side.length){conflict=true;break}
				const m=g.masses[g.nodes[v].masses[0]]
				if(m.holes||!m.runs.some(([y,a,b])=>Math.round(head.y)===y&&a<=Math.round(head.x)&&b>=Math.round(head.x))){conflict=true;break}
				supported??=portSupport(g,im)
				if(!supported(m)){conflict=true;break}
				side=unique(m.nodes.flatMap(i=>incident[i]).filter(e=>!route.includes(e)))
				if(side.length!==2||side.some(e=>!labels(e).length)){conflict=true;break}
				mass=m.id
			}
			const arms=side.filter(e=>labels(e).length)
			if(!arms.length){
				if(v===tips[0]&&head&&side.length===2){
					const leaves=side.filter(e=>incident[e.a+e.b-v].length===1)
					if(leaves.length===1){
						const branch=side.find(e=>e!==leaves[0]),joint=branch.a+branch.b-v
						const rest=incident[joint].filter(e=>e!==branch)
						if(rest.length===2&&rest.every(e=>incident[e.a+e.b-joint].length===1)&&valid([...side,...rest]))fork.push(...side,...rest)
					}
				}
				continue
			}
			const common=labels(arms[0]).filter(k=>arms.every(e=>labels(e).includes(k)))
			if(common.length!==1||!arms.every(e=>valid([e]))){conflict=true;break}
			marks.push({v,row:common[0],arms:sorted(arms.map(e=>e.id))})
		}
		if(conflict||!marks.length)continue
		const staves=sorted(marks.map(m=>Number(m.row.split('/')[0])))
		if(!staves.includes(s.staff))continue
		const all=staves.flatMap(i=>r.staves.find(t=>t.id===i).rows.map((_,j)=>i+'/'+j))
		const names=marks.map(t=>t.row)
		if(all.indexOf(names[0])>all.indexOf(names.at(-1)))names.reverse()
		const missing=all.filter(n=>!names.includes(n))
		if(missing.some(n=>n!==all[0]&&n!==all.at(-1))||names.join()!==all.filter(n=>names.includes(n)).join())continue
		if(mass!=null&&!marks.some(m=>m.v===tips[0]&&(m.row===all[0]||m.row===all.at(-1))))continue
		if(staves.length===1){
			const system=r.systems.find(q=>q.staves.includes(s.staff))
			if(!system||system.staves.length!==1||missing.length>1||s.beams.length)continue
			if(mass!=null&&missing.length)continue
			if(head&&mass==null&&!(fork.length&&signals.some(t=>t.kind==='cap-lipit')))continue
			if(head&&marks.some(m=>m.arms.length!==2))continue
		}else{
			if(!staves.every((i,j)=>!j||i===staves[j-1]+1))continue
			if(head&&mass==null)continue
		}
		if(r.symbols.some(t=>t.stem===s.id||s.heads.includes(t.head)||t.heads?.some(i=>s.heads.includes(i)))||
			r.links.accidentalHead.some(t=>s.heads.includes(t.head))||r.unexplained.some(t=>t.ledgerHeads?.some(i=>s.heads.includes(i))))continue
		if(s.beams.length>1)continue
		let split=null
		if(s.beams.length){
			const b=r.beams.find(b=>b.id===s.beams[0])
			if(!b||b.stems.length!==2||!b.stems.includes(s.id))continue
			const peer=r.stems.find(t=>t.id!==s.id&&b.stems.includes(t.id))
			if(!peer||peer.beams.length!==1||!r.beamGroups.some(a=>a.length===2&&a.includes(s.id)&&a.includes(peer.id)))continue
			const rail=unique(b.lineIds.flatMap(i=>edges.get(i)))
			const contacts=rail.filter(e=>ends(e).includes(tips[1]))
			if(!contacts.length||!contacts.every(e=>valid([e])&&labels(e).some(k=>names.includes(k))))continue
			const reached=new Set([tips[1]])
			for(const v of reached)for(const e of rail)if(ends(e).includes(v))reached.add(e.a+e.b-v)
			const other=unique(peer.lineIds.flatMap(i=>edges.get(i))).filter(e=>rail.includes(e))
			if(!other.length||other.some(e=>ends(e).some(i=>reached.has(i))||!valid([e])))continue
			split={peer:peer.id,contacts:sorted(contacts.map(e=>e.id)),other:sorted(other.map(e=>e.id))}
		}
		out.push({line,split,stem:s.id,heads:[...s.heads],staves,marks,tips,edges:sorted(route.map(e=>e.id)),
			mass:mass??null,fork:sorted(fork.map(e=>e.id)),missing,beams:[...s.beams]})
	}
	return out.filter(p=>!out.some(q=>p!==q&&p.edges.some(i=>q.edges.includes(i)))).sort((a,b)=>a.line-b.line)
}
function merge({g,r,raw},proof){
	const {stem,heads,beams,split,line,staves,tips}=proof
	const touched=u=>u.touches.stems.includes(stem)||u.touches.heads.some(i=>heads.includes(i))||u.touches.beams.some(i=>beams.includes(i))
	const records=r.unexplained.filter(touched),disagreements=r.disagree.filter(touched)
	const sites=r.stems.filter(s=>s.id===stem||s.id===split?.peer)
	const notes=r.heads.filter(h=>sites.some(s=>s.heads.includes(h.id)))
	const affected=t=>t.stems?.includes(stem)||t.near?.includes(stem)||t.heads?.some(i=>heads.includes(i))
	const signals=r.signals.flatMap((t,i)=>affected(t)?[{i,t}]:[])
	const before=structuredClone({sites,notes,records,disagreements,signals,groups:r.beamGroups,
		bars:r.beams.filter(b=>beams.includes(b.id)),hs:r.links.headStem,sb:r.links.beamStem,
		order:{heads:r.heads.map(h=>h.id),stems:r.stems.map(s=>s.id),beams:r.beams.map(b=>b.id)}})
	const id=1+Math.max(-1,...r.barlines.map(b=>b.id))
	const [a,b]=tips.map(i=>g.nodes[i])
	const U=((a.x+b.x)*r.frame.d[0]+(a.y+b.y)*r.frame.d[1])/2
	const u=Object.fromEntries(r.staves.filter(s=>staves.includes(s.id)).map(s=>[s.id,(U-s.U0)/s.S]))
	r.barlines.push({id,lineId:line,lineIds:[line],edges:proof.edges,staves,x1:a.x,y1:a.y,x2:b.x,y2:b.y,
		U,u,thickness:raw.get(line).thickness,multi:staves.length>1,hypothesis:true,proof})
	r.stems=r.stems.filter(s=>s.id!==stem)
	r.heads=r.heads.filter(h=>!heads.includes(h.id))
	r.beams=r.beams.filter(t=>!beams.includes(t.id))
	r.links.headStem=r.links.headStem.filter(t=>t.stemId!==stem)
	r.links.beamStem=r.links.beamStem.filter(t=>!beams.includes(t.beamId))
	r.beamGroups=r.beamGroups.filter(t=>!t.includes(stem))
	for(const t of [...records,...disagreements]){
		if(t.touches.stems.includes(stem)&&!t.touches.barlines.includes(id))t.touches.barlines.push(id)
		t.touches.stems=t.touches.stems.filter(i=>i!==stem)
		t.touches.heads=t.touches.heads.filter(i=>!heads.includes(i))
		t.touches.beams=t.touches.beams.filter(i=>!beams.includes(i))
		if(t.stemContacts)t.stemContacts=t.stemContacts.filter(q=>q.stem!==stem)
	}
	// An unrelated dot can legitimately have no stem. Only remove
	// signals whose last owner actually disappears in this edit.
	for(const {i,t} of signals.reverse()){
		if(t.stems?.includes(stem)&&t.stems.length===1){
			r.signals.splice(i,1)
			continue
		}
		if(t.stems)t.stems=t.stems.filter(i=>i!==stem)
		if(t.near)t.near=t.near.filter(i=>i!==stem)
		if(t.heads)t.heads=t.heads.filter(i=>!heads.includes(i))
	}
	if(split){
		const peer=r.stems.find(s=>s.id===split.peer)
		peer.beams=[]
		peer.alternatives=[...peer.alternatives||[],{beamCount:peer.beamCount,source:'trasee separate'}]
		peer.beamCount=0
		peer.hypothesis=true
		for(const h of notes.filter(h=>peer.heads.includes(h.id))){
			h.duration=null
			h.hypothesis=true
		}
		r.signals.push({kind:'grindă-ambiguă',stems:[peer.id],heads:peer.heads,hypothesis:true,source:'row-crossing-bars'})
	}
	r.staffSignals.push({kind:'limită-candidată',source:'row-crossing-bars',barline:id,staves,before,hypothesis:true,
		note:'Traseu prin rânduri consecutive. Lectura de tijă rămâne în arhivă, iar măsurile rămân deschise.'})
}
module.exports={hooks,merge}
