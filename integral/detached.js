'use strict'
const {pathEnds}=require('./connectors')
function tree(edges){
	const adj=new Map()
	for(const {a,b} of edges)for(const [i,j] of [[a,b],[b,a]]){
		if(!adj.has(i))adj.set(i,[])
		adj.get(i).push(j)
	}
	if(!adj.size||adj.size!==edges.length+1)return false
	const seen=new Set([edges[0].a])
	for(const i of seen)for(const j of adj.get(i))seen.add(j)
	return seen.size===adj.size
}

function candidates({relations:r,res}){
	const g=res.graph,us=r.unexplained.filter(u=>u.kind==='trăsătură')
	const blocked=v=>['heads','beams','stems','barlines'].some(k=>v.touches[k].length)
	const used=new Set([...r.stems,...r.beams,...r.barlines,...r.staves.flatMap(t=>t.rows)].flatMap(t=>t.lineIds))
	const rows=new Map(r.staves.flatMap(t=>t.rows.flatMap((row,i)=>row.lineIds.map(id=>[id,[t.id,i]]))))
	const on=new Map()
	for(const e of g.edges)for(const id of e.lineIds)if(rows.has(id))for(const n of [e.a,e.b]){
		if(!on.has(n))on.set(n,new Map())
		on.get(n).set(rows.get(id).join('/'),rows.get(id))
	}
	const coord=([x,y],d)=>x*d[0]+y*d[1]
	const U=q=>coord(q,r.frame.d),V=q=>coord(q,r.frame.n)
	const mid=pts=>pts[pts.length>>1].map(Math.round)
	const heads=[],stems=[]
	for(const u of us){
		if(blocked(u)||u.touches.masses.length)continue
		const es=u.edges.map(i=>g.edges[i]),ends=pathEnds(es)
		const ls=u.lineIds.filter(i=>!used.has(i)&&es.every(e=>e.lineIds.includes(i)))
		if(ends.length!==2||!ls.length)continue
		const free=ends.filter(i=>g.nodes[i].degree===1)
		if(free.length===2&&u.touches.strokes.length===1&&u.touches.rows.length>=2&&ls.length===1){
			const l=res.lines.find(l=>l.id===ls[0])
			if(l.gaps)continue
			const cuts=u.touches.rows.map(t=>t[1]).sort((a,b)=>a-b)
			if(u.staves.length!==1||cuts.some((x,i)=>i&&x!==cuts[i-1]+1))continue
			stems.push({id:u.id,line:l.id,staff:u.staves[0],cuts,xy:mid(l.points)})
		}
		if(free.length!==1)continue
		const other=ends.find(i=>i!==free[0])
		if(on.get(other)?.size!==1)continue
		const [staff,row]=[...on.get(other).values()][0]
		const pts=es.flatMap(e=>e.points)
		heads.push({id:u.id,staff,row,xy:mid(pts)})
	}
	// Two kinds of isolated ink can carry a ledger crossing. Keep competing
	// hypotheses even if the junction happens to belong to text.
	const ledger=[]
	const beamAt=new Map()
	for(const b of r.beams)for(const id of b.lineIds){
		if(!beamAt.has(id))beamAt.set(id,new Set())
		beamAt.get(id).add(b)
	}
	const touching=new Map()
	for(const e of g.edges)for(const id of e.lineIds)if(beamAt.has(id))for(const i of [e.a,e.b]){
		if(!touching.has(i))touching.set(i,new Set())
		for(const b of beamAt.get(id))touching.get(i).add(b)
	}
	const byId=new Map(us.map(u=>[u.id,u]))
	const seen=new Set()
	for(const u of us){
		if(seen.has(u))continue
		const c=new Set([u])
		for(const v of c)for(const i of v.touches.strokes)if(byId.has(i))c.add(byId.get(i))
		for(const v of c)seen.add(v)
		const vs=[...c]
		if(vs.some(v=>v.touches.heads.length||v.touches.stems.length||v.touches.barlines.length||v.touches.masses.length))continue
		if(vs.some(v=>v.touches.beams.length)){
			const edges=vs.flatMap(v=>v.edges).map(i=>g.edges[i])
			const ends=pathEnds(edges)
			const free=ends.filter(i=>g.nodes[i].degree===1)
			if(ends.length!==2||free.length!==1)continue
			const tip=ends.find(i=>i!==free[0])
			const groups=touching.get(tip)
			if(groups?.size!==1)continue
			const [beam]=groups
			if(vs.some(v=>v.touches.beams.some(i=>i!==beam.id)))continue
			const staffIds=new Set(vs.flatMap(v=>v.touches.rows.map(t=>t[0])))
			if(staffIds.size!==1)continue
			const [staff]=staffIds
			if(beam.stems.some(i=>r.stems.find(s=>s.id===i)?.staff!==staff))continue
			const cuts=[...new Set(vs.flatMap(v=>v.touches.rows.map(t=>t[1])))].sort((a,b)=>a-b)
			const last=r.staves.find(t=>t.id===staff).rows.length-1
			if(cuts.length<2||cuts.some((x,i)=>i&&x!==cuts[i-1]+1)||cuts.includes(0)===cuts.includes(last))continue
			const side=cuts.includes(0)?0:last
			const start=edges.find(e=>e.a===free[0]||e.b===free[0])
			const body=edges.filter(e=>!e.lineIds.some(id=>beam.lineIds.includes(id)))
			if(!body.includes(start)||!edges.some(e=>(e.a===tip||e.b===tip)&&e.lineIds.some(id=>beam.lineIds.includes(id))))continue
			const ids=start.lineIds.filter(i=>!used.has(i)&&body.every(e=>e.lineIds.includes(i)))
			if(ids.length!==1)continue
			const l=res.lines.find(l=>l.id===ids[0])
			if(l.gaps)continue
			stems.push({id:u.id,line:l.id,staff,cuts,xy:mid(l.points),side,group:beam.id,tip})
			continue
		}
		const es=vs.flatMap(v=>v.edges).map(i=>g.edges[i])
		// A split stem may have a continuation at just one outer row.
		if(vs.some(v=>v.touches.rows.length)){
			const ends=pathEnds(es)
			if(vs.length!==2||ends.length!==2||ends.some(i=>g.nodes[i].degree!==1))continue
			for(const a of vs){
				const b=vs.find(v=>v!==a)
				if(a.touches.rows.length<2||a.staves.length!==1||b.touches.rows.length!==1)continue
				const [staff,side]=b.touches.rows[0]
				const cuts=a.touches.rows.map(t=>t[1]).sort((a,b)=>a-b)
				const last=r.staves.find(t=>t.id===staff).rows.length-1
				if(staff!==a.staves[0]||![0,last].includes(side)||!cuts.includes(side)||cuts.includes(last-side)||cuts.some((x,i)=>i&&x!==cuts[i-1]+1))continue
				const ls=a.lineIds.filter(i=>!used.has(i)&&a.edges.every(j=>g.edges[j].lineIds.includes(i)))
				if(ls.length!==1)continue
				const l=res.lines.find(l=>l.id===ls[0])
				if(l.gaps)continue
				stems.push({id:a.id,line:l.id,staff,cuts,xy:mid(l.points),side,extension:b.id})
			}
			continue
		}
		const ids=[...new Set(es.flatMap(e=>[e.a,e.b]))]
		if(!tree(es)||ids.filter(i=>g.nodes[i].degree===1).length!==4)continue
		const junctions=ids.map(i=>g.nodes[i]).filter(n=>n.degree>2)
		if(!junctions.length)continue
		const xy=['x','y'].map(k=>Math.round(junctions.reduce((a,n)=>a+n[k],0)/junctions.length))
		ledger.push({id:u.id,xy,kind:'fork'})
	}
	for(const u of r.unexplained.filter(u=>u.kind==='masă'&&u.class==='cap-posibil'&&!blocked(u)&&!u.touches.rows.length)){
		const m=g.masses.find(m=>m.id===u.id)
		const arms=g.edges.filter(e=>m.nodes.includes(e.a)!==m.nodes.includes(e.b))
		if(arms.length!==2||!arms.every(e=>g.nodes[m.nodes.includes(e.a)?e.b:e.a].degree===1))continue
		ledger.push({id:u.id,xy:[m.x,m.y].map(Math.round),kind:'mass'})
	}
	const out=[]
	for(const s of stems){
		// Compare order in the staff frame, with no distance test.
		const cuts=s.cuts
		const known=r.heads.filter(h=>h.staff===s.staff).map(h=>U([h.x,h.y]))
		for(const b of r.barlines)if(b.staves.includes(s.staff))known.push(b.U)
		for(const t of r.stems)if(t.staff===s.staff)known.push(U([t.x1,t.y1]),U([t.x2,t.y2]))
		for(const t of stems)if(t!==s&&t.staff===s.staff)known.push(U(t.xy))
		const x=U(s.xy)
		for(const h of ledger){
			const y=U(h.xy),v=V(h.xy)
			const above=r.staves.filter(t=>t.rows.at(-1).a+t.rows.at(-1).b*y<v).at(-1)
			const below=r.staves.find(t=>t.rows[0].a+t.rows[0].b*y>v)
			if(known.some(q=>(q-x)*(q-y)<0))continue
			if(s.side!==undefined){
				if(h.kind==='mass'&&(s.side===0?below:above)?.id===s.staff)out.push({s,h})
				continue
			}
			if(cuts[0]===1&&cuts.at(-1)===r.staves.find(t=>t.id===s.staff).rows.length-2)continue
			if(above?.id===s.staff&&cuts.at(-1)===above.rows.length-2||below?.id===s.staff&&cuts[0]===1)out.push({s,h})
		}
		if(s.side!==undefined)continue
		for(const h of heads.filter(h=>h.staff===s.staff&&(h.row<cuts[0]||h.row>cuts.at(-1)))){
			const y=U(h.xy)
			if(known.some(q=>(q-x)*(q-y)<0))continue
			out.push({s,h})
		}
	}
	return out
}

function resolve(options){
	return options.map(({s,h})=>{
		const owners=options.filter(t=>t.h.id===h.id&&t.h.kind===h.kind)
		const alternatives=options.filter(t=>t.s.line===s.line)
		const conflicts=[]
		if(owners.length!==1)conflicts.push('multiple-stems')
		if(alternatives.length!==1)conflicts.push('multiple-heads')
		return {line:s.line,staff:s.staff,cuts:s.cuts,stroke:s.id,extension:s.extension,group:s.group,tip:s.tip,
			source:h.kind||'branch',region:h.id,xy:h.xy,contact:'unproven',pending:!!conflicts.length,conflicts}
	})
}
module.exports={candidates,resolve,tree}
