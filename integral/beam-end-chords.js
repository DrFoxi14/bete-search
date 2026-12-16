'use strict'
const {evidence,chain}=require('./beam-lanes')
const {portSupport}=require('./ink-ports')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const endsOf=vs=>[vs[0],vs.at(-1)]
const other=(e,v)=>e.a===v?e.b:e.a
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)

// Require a separate arm for each shaft. Retain the old assignment
// as an alternative even when both branches are supported.
function hooks(ctx,im){
	const {g,r,rows,free}=ctx,{incident,byId,ink}=evidence(ctx,im)
	const on=(e,s)=>s.lineIds.some(i=>ink(i).includes(e))
	const levels=e=>e.lineIds.filter(i=>rows.has(i)&&ink(i).includes(e)).map(i=>rows.get(i))
	const valid=e=>continuous([sampled(e)],g.nodes,im)
	const leaf=i=>incident[i].length===1&&!g.nodes[i].masses.length
	const out=[]
	let support
	for(const [slot,t] of r.signals.entries()){
		if(t.kind!=='grindă-ambiguă'||!t.endpointConflicts?.length||t.stems.length!==2)continue
		const p=t.proof,m=g.masses[p.mass],bridge=r.beams.find(b=>b.id===t.beams[0])
		if(!bridge||!t.stems.every(i=>bridge.stems.includes(i)&&r.links.beamStem.some(q=>q.stemId===i&&q.beamId===bridge.id)))continue
		const old=r.heads.find(h=>h.id===p.head)
		if(!old||old.stems.length!==1||old.stems[0]!==p.massStem||r.links.accidentalHead.some(q=>q.headId===old.id))continue
		support??=portSupport(g,im)
		if(!support(m)||!p.edges.every(i=>valid(byId.get(i))))continue
		const parts=[]
		for(const id of t.stems){
			const s=r.stems.find(s=>s.id===id)
			if(!s?.freePoint||!s.heads.every(i=>r.links.headStem.some(q=>q.headId===i&&q.stemId===id)))break
			const options=[]
			const ports=id===p.massStem?m.nodes.filter(i=>incident[i].length===1&&on(incident[i][0],s)):
				ends(byId.get(p.bridge)).filter(i=>incident[i].some(e=>e.id!==p.bridge&&on(e,s)))
			if(ports.length!==1)break
			const add=(root,line,es,proof,role)=>{
				const body=sorted(es.map(e=>e.id)),edges=sorted(proof.map(e=>e.id))
				if(!proof.every(valid)||r.symbols.some(q=>q.lineIds?.includes(line)||q.edges?.some(i=>body.includes(i))))return
				const records=r.unexplained.filter(u=>u.kind==='trăsătură'&&u.edges?.some(i=>body.includes(i)))
				if(!records.length||records.some(u=>u.class||u.touches.heads.length||u.touches.beams.length))return
				if(records.some(u=>r.signals.some(a=>a.items?.some(i=>i.kind===u.kind&&i.id===u.id)&&
					!(a.kind==='steag-ambiguu'&&a.stems.includes(id)))))return
				options.push({stem:id,root,line,port:ports[0],body,edges,role,records:sorted(records.map(u=>u.id))})
			}
			if(t.endpointConflicts.includes(id)){
				const roots=g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1])
				if(roots.length!==1)break
				const root=roots[0].id
				for(const line of sorted(incident[root].flatMap(e=>e.lineIds.filter(free)))){
					const es=ink(line),vs=chain(es)
					if(!vs||!endsOf(vs).includes(root)||vs.some(i=>g.nodes[i].masses.length))continue
					const far=root===vs[0]?vs.at(-1):vs[0]
					const shaft=incident[root].filter(e=>!es.includes(e)&&on(e,s))
					const tails=incident[far].filter(e=>!es.includes(e)&&leaf(other(e,far)))
					if(shaft.length!==1||(!leaf(far)&&!tails.length))continue
					const sides=vs.flatMap(i=>incident[i].filter(e=>!es.includes(e)&&!shaft.includes(e)&&levels(e).length))
					const labels=[...new Set(sides.flatMap(levels))]
					if(sides.length!==2||labels.length!==1||!labels[0].startsWith(s.staff+'/'))continue
					if(!leaf(far)&&!tails.every(e=>e.lineIds.includes(line)))continue
					add(root,line,es,[...es,...sides,...shaft,...tails],'terminal')
				}
			}else{
				for(const u of r.unexplained){
					if(u.kind!=='trăsătură'||u.edges?.length!==1||!u.touches.stems.includes(id))continue
					const arm=byId.get(u.edges[0])
					for(const line of arm.lineIds.filter(i=>free(i)&&ink(i).includes(arm)))for(const root of ends(arm)){
						const tip=other(arm,root)
						const shaft=incident[root].filter(e=>e!==arm&&on(e,s))
						if(shaft.length!==2)continue
						for(const side of shaft){
							const j=other(side,root)
							const across=incident[tip].filter(e=>other(e,tip)===j&&levels(e).some(l=>l.startsWith(s.staff+'/')))
							if(across.length!==1)continue
							const row=levels(across[0])
							const continuation=incident[tip].filter(e=>e!==arm&&e!==across[0]&&levels(e).some(l=>row.includes(l)))
							if(continuation.length!==1||!ink(line).includes(continuation[0]))continue
							add(root,line,[arm],[arm,...shaft,...across,...continuation],'cycle')
						}
					}
				}
			}
			if(options.length!==1)break
			parts.push(options[0])
		}
		if(parts.length!==2||parts[0].line===parts[1].line)continue
		out.push({slot,beam:bridge.id,parts,mass:m.id,old:p.head,replace:p.massStem,
			edges:sorted([...p.edges,...parts.flatMap(q=>q.edges)])})
	}
	return out.sort((a,b)=>a.beam-b.beam)
}
module.exports={hooks}
