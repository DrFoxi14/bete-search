'use strict'
const {evidence}=require('./beam-lanes')
const {portSupport}=require('./ink-ports')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a

// At a common ink region, two row ports, a shaft and a beam exit
// leave one independent terminal branch. The beam exit may turn
// through a degree-two corner shared with the shaft.
function hooks(ctx,im){
	const {g,r,rows,free}=ctx,{incident,ink,strokes}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const out=[]
	let supported
	for(const m of g.masses){
		if(m.nodes.length!==5||m.nodes.some(v=>incident[v].length!==1))continue
		const es=m.nodes.map(v=>incident[v][0])
		if(new Set(es).size!==es.length)continue
		const labels=es.map(e=>e.lineIds.filter(i=>rows.has(i)&&ink(i).includes(e)))
		if(labels.flat().length!==2||new Set(labels.flat()).size!==1)continue
		const [row]=labels.flat(),staff=Number(rows.get(row).split('/')[0])
		const arms=es.filter((e,i)=>!labels[i].length)
		const sides=es.filter(e=>!arms.includes(e)).map(e=>U(g.nodes[other(e,m.nodes[es.indexOf(e)])]))
		if(!(Math.min(...sides)<U(m)&&U(m)<Math.max(...sides)))continue
		const leaves=arms.filter(e=>e.lineIds.length===1&&free(e.lineIds[0])&&ink(e.lineIds[0]).includes(e)&&
			ends(e).some(v=>!m.nodes.includes(v)&&!g.nodes[v].masses.length&&incident[v].length===1))
		if(leaves.length!==1)continue
		const [leaf]=leaves,[line]=leaf.lineIds,root=m.nodes[es.indexOf(leaf)],tip=other(leaf,root)
		const records=strokes.filter(u=>u.edges.includes(leaf.id))
		if(records.length!==1||records[0].class||records[0].edges.length!==1||ink(line).length!==1)continue
		if(r.symbols.some(q=>q.edges?.includes(leaf.id)||q.masses?.includes(m.id))||
			r.signals.some(q=>q.items?.some(i=>i.kind==='masă'&&i.id===m.id)))continue
		const ports=arms.filter(e=>e!==leaf)
		for(const s of r.stems){
			if(s.staff!==staff||s.beams.length!==1||s.beamCount!==1||!s.heads.length)continue
			const b=r.beams.find(b=>b.id===s.beams[0]&&b.stems.length===2&&b.stems.includes(s.id))
			if(!b||!r.beamGroups.some(a=>a.length===2&&a.every(i=>b.stems.includes(i))))continue
			const t=r.stems.find(t=>t.id!==s.id&&b.stems.includes(t.id)&&t.staff===staff&&t.beams.includes(b.id))
			if(!t||t.beams.length!==1||t.beamCount!==1||!t.heads.length||![s,t].every(v=>r.links.beamStem.filter(q=>q.stemId===v.id&&q.beamId===b.id).length===1&&
				v.heads.every(h=>r.links.headStem.some(q=>q.stemId===v.id&&q.headId===h))))continue
			const shaft=e=>s.lineIds.some(i=>ink(i).includes(e))
			const primary=e=>b.lineIds.some(i=>ink(i).includes(e))
			for(const entry of ports.filter(shaft)){
				const exit=ports.find(e=>e!==entry)
				let turn
				if(!primary(exit)){
					const v=other(exit,m.nodes[es.indexOf(exit)])
					if(!shaft(exit)||incident[v].length!==2||g.nodes[v].masses.length)continue
					turn=incident[v].find(e=>e!==exit&&primary(e))
					if(!turn)continue
				}
				const step=U(g.nodes[tip]),start=U(g.nodes[root])
				const targets=r.heads.filter(h=>t.heads.includes(h.id))
				if(targets.length!==t.heads.length||!targets.every(h=>Math.min(start,U(h))<step&&step<Math.max(start,U(h))))continue
				const paths=turn?[...es,turn]:es
				if(!paths.every(e=>continuous([sampled(e)],g.nodes,im)))continue
				supported??=portSupport(g,im)
				if(!supported(m))continue
				out.push({mass:m.id,row,root,tip,line,stem:s.id,peer:t.id,primary:b.id,
					entry:entry.id,exit:exit.id,turn:turn?.id,body:[leaf.id],records:[records[0].id],
					edges:paths.map(e=>e.id).sort((a,b)=>a-b)})
			}
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.stem===q.stem||p.line===q.line||p.mass===q.mass))).sort((a,b)=>a.stem-b.stem)
}
module.exports={hooks}
