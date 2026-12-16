'use strict'
const {evidence}=require('./beam-lanes')
const {terminalSample}=require('./terminal-sample')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const ids=a=>a.map(e=>e.id).sort((a,b)=>a-b)
const only=a=>a.length===1?a[0]:undefined

// Two fragments meet inside an existing head. Follow the outer one
// into the alleged flag, accounting for every edge of that hypothesis.
function flagLedgers(ctx,im){
	const {g,r,rows,free}=ctx
	const {byId,incident,ink,valid}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const at=(v,p)=>p&&g.nodes[v].x===p[0]&&g.nodes[v].y===p[1]
	const owned=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const out=[]
	for(const [slot,flag] of r.signals.entries()){
		if(flag.kind!=='steag-ambiguu'||flag.stems?.length!==1||flag.heads?.length!==1||!flag.items?.length)continue
		const s=r.stems.find(t=>t.id===flag.stems[0]),h=r.heads.find(t=>t.id===flag.heads[0])
		if(!s||!h||s.staff!==h.staff||s.heads.length!==1||s.heads[0]!==h.id||h.stems.length!==2||!h.stems.includes(s.id)||s.beams.length||s.beamCount)continue
		const peer=r.stems.find(t=>t.id!==s.id&&h.stems.includes(t.id))
		if(!peer||peer.staff!==s.staff||peer.lineId!==s.lineId||!peer.heads.includes(h.id))continue
		const segment=t=>only(ink(s.lineId).filter(e=>ends(e).some(v=>at(v,t.headPoint))&&ends(e).some(v=>at(v,t.freePoint))))
		const near=segment(s),prior=segment(peer)
		if(!near||!prior||near===prior)continue
		const root=ends(near).find(v=>at(v,s.freePoint)),base=other(near,root)
		const mid=ends(prior).find(v=>at(v,peer.headPoint))
		const mass=only(g.nodes[base].masses.filter(i=>g.nodes[mid].masses.includes(i)))
		if(mass==null||mid===base||g.nodes[root].masses.length)continue
		const m=g.masses[mass],staff=r.staves.find(t=>t.id===s.staff)
		const outside=v=>staff.rows.every(l=>V(g.nodes[v])>l.a+l.b*U(g.nodes[v]))
		if(!outside(root)||V(g.nodes[mid])>=V(g.nodes[base]))continue
		const parts=flag.items.map(z=>z.kind==='trăsătură'&&r.unexplained.find(t=>t.kind===z.kind&&t.id===z.id))
		if(parts.some(t=>!t?.edges?.length||t.class==='linie-suplimentară'))continue
		const es=parts.flatMap(t=>t.edges.map(i=>byId.get(i)))
		if(new Set(es).size!==es.length||es.some(e=>owned.has(e.id)||e.lineIds.some(i=>rows.has(i)&&ink(i).includes(e))))continue
		const leaf=(e,v)=>incident[other(e,v)].length===1
		const arms=incident[root].filter(e=>e!==near)
		const bridge=only(arms.filter(e=>!leaf(e,root)))
		if(!bridge||arms.length!==3)continue
		const far=other(bridge,root),tail=incident[far].filter(e=>e!==bridge)
		if(!outside(far)||U(g.nodes[far])>=U(g.nodes[root])||tail.length!==2)continue
		const low=only(tail.filter(e=>leaf(e,far))),link=only(tail.filter(e=>!leaf(e,far)))
		if(!low||!link)continue
		const split=other(link,far),tips=incident[split].filter(e=>e!==link)
		if(tips.length!==2||!tips.every(e=>leaf(e,split))||U(g.nodes[split])>=U(g.nodes[far]))continue
		const right=only(arms.filter(e=>e!==bridge&&U(g.nodes[other(e,root)])>U(g.nodes[root])))
		const high=only(arms.filter(e=>e!==bridge&&U(g.nodes[other(e,root)])<U(g.nodes[root])))
		if(!right||!high||V(g.nodes[other(high,root)])>=V(g.nodes[root])||V(g.nodes[other(low,far)])<=V(g.nodes[far]))continue
		const body=[...arms,...tail,...tips]
		if(es.length!==body.length||body.some(e=>!es.includes(e)))continue
		const vertices=new Set(body.flatMap(ends))
		if(vertices.size!==body.length+1||[...vertices].some(v=>g.nodes[v].masses.length))continue
		const branchLine=only(bridge.lineIds.filter(i=>free(i)&&ink(i).includes(bridge)&&[high,right,low,link].every(e=>e.lineIds.includes(i))))
		const ledgerLine=only(link.lineIds.filter(i=>free(i)&&[link,...tips].every(e=>ink(i).includes(e))))
		if(branchLine==null||ledgerLine==null||ledgerLine===branchLine)continue
		const runs=m.runs.map(([y,x,z])=>({a:mid,b:base,points:[[x,y],[z,y]]}))
		const corrected=body.map(e=>{
			const v=ends(e).find(i=>incident[i].length===1)
			return v==null?e:terminalSample(e,g.nodes,v)
		})
		if(corrected.some(e=>!e)||!valid(corrected)||!valid([...corrected,near,prior,...runs]))continue
		const proof={slot,root,far,mass,peer:peer.id,branchLine,ledgerLine,bridge:bridge.id,
			edges:ids([high,low,bridge]),ledger:ids([right,bridge,link,...tips]),shaft:ids([near,prior]),
			tips:[...vertices].filter(v=>incident[v].length===1).sort((a,b)=>a-b)}
		out.push({stem:s.id,staff:s.staff,proof})
	}
	return out.filter(c=>!out.some(t=>t!==c&&(t.stem===c.stem||[...c.proof.edges,...c.proof.ledger].some(i=>t.proof.edges.includes(i)||t.proof.ledger.includes(i))))).sort((a,b)=>a.stem-b.stem)
}
module.exports={flagLedgers}
