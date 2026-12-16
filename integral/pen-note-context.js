'use strict'
// Reading order belongs to the staff frame. It directs review, never pitch.
const unique=a=>[...new Set(a)].sort((a,b)=>a-b)
function context({relations:r,res:{graph:g}}){
	const dot=([a,b],[x,y])=>a*x+b*y
	const U=p=>dot(r.frame.d,p),V=p=>dot(r.frame.n,p),point=p=>[p.x,p.y]
	const points=t=>(t.edges||[]).flatMap(i=>g.edges[i].points)
	const bars=staff=>r.barlines.filter(b=>b.staves.includes(staff)).sort((a,b)=>a.U-b.U)
	const between=(a,x,b)=>a<x&&x<b
	const boundary=(staff,u)=>{
		const bs=bars(staff)
		return [bs.filter(b=>b.U<u).at(-1)?.id??null,bs.find(b=>b.U>u)?.id??null]
	}
	const heads=r.heads.map(h=>{
		const u=U(point(h)),staff=h.staff
		const fromHead=h.stems,fromStem=r.stems.filter(s=>s.heads.includes(h.id)).map(s=>s.id)
		const links=r.links.headStem.filter(l=>l.headId===h.id).map(l=>l.stemId)
		const stems=unique([...fromHead,...fromStem,...links]).map(id=>({id,reciprocal:[fromHead,fromStem,links].every(a=>a.includes(id))}))
		return {id:h.id,staff,u,bars:boundary(staff,u),stems,before:[],after:[],lines:[]}
	})
	const edges=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const occupied=new Set([...r.stems,...r.beams,...r.barlines].flatMap(t=>t.lineIds||[]))
	const signs=[],lines=[],dots=[]
	for(const t of r.symbols.filter(t=>['bemol','becar','diez','becar-sau-diez'].includes(t.kind))){
		const ink=points(t).concat((t.masses||[]).map(i=>point(g.masses[i])))
		if(!ink.length)continue
		const right=Math.max(...ink.map(U))
		const prior=r.links.accidentalHead.filter(l=>l.symbol===t.id).map(l=>l.head)
		const next=heads.filter(h=>h.staff===t.staff&&h.u>right&&!bars(t.staff).some(b=>right<=b.U&&b.U<=h.u))
		const first=Math.min(...next.map(h=>h.u))
		const carriers=next.filter(h=>h.u===first).flatMap(h=>h.stems.filter(s=>s.reciprocal).map(s=>s.id))
		const direct=r.links.accidentalHead.filter(l=>l.symbol===t.id&&l.contact==='shared-row')
		const targets=direct.length?next.filter(h=>direct.some(l=>l.head===h.id)&&h.stems.some(s=>s.reciprocal)):
			next.filter(h=>h.u===first||h.stems.some(s=>s.reciprocal&&carriers.includes(s.id)))
		const st=r.staves.find(s=>s.id===t.staff)
		const band=p=>st.rows.filter(row=>V(p)>row.a+row.b*U(p)).length
		const rim=r.accidentalEvidence?.find(a=>a.symbol===t.id)?.rim
		const spans=new Set((rim?points({edges:rim}):ink).map(band))
		const left=Math.min(...ink.map(U))
		const previous=heads.filter(h=>h.staff===t.staff&&h.u<left&&h.stems.some(s=>s.reciprocal)&&
			!bars(t.staff).some(b=>h.u<=b.U&&b.U<=right))
		const aligned=targets.filter(h=>spans.has(band(point(r.heads.find(q=>q.id===h.id)))))
		const preceding=previous.length>0
		const headerOpen=!bars(t.staff).some(b=>b.U<left)&&!previous.some(h=>h.stems.some(s=>s.reciprocal&&
			r.beams.some(b=>b.stems.length>1&&b.stems.includes(s.id)&&r.stems.find(q=>q.id===s.id)?.beams.includes(b.id))))
		const priority=preceding&&!headerOpen&&aligned.length===1?aligned[0].id:null
		for(const h of targets)h.before.push(t.id)
		signs.push({id:t.id,kind:t.kind,priority,headerOpen,preceding,prior,targets:targets.map(h=>h.id),unassigned:true})
	}
	for(const [i,t] of r.signals.entries()){
		if(t.kind!=='punct-ambiguu')continue
		const masses=(t.items||[]).filter(q=>q.kind==='masă').map(q=>q.id)
		const targets=heads.filter(h=>t.heads?.includes(h.id)&&masses.length&&masses.every(k=>{
			const end=U(point(g.masses[k]))
			return h.u<end&&!bars(h.staff).some(b=>h.u<=b.U&&b.U<=end)
		}))
		for(const h of targets)h.after.push(i)
		dots.push({signal:i,masses,prior:t.heads||[],targets:targets.map(h=>h.id),unassigned:true})
	}
	for(const t of r.unexplained.filter(t=>t.kind==='trăsătură')){
		const prior=t.ledgerHeads||[]
		if(prior.length){
			for(const h of heads.filter(h=>prior.includes(h.id)))h.lines.push(t.id)
			lines.push({id:t.id,prior,targets:prior,source:'existing'})
			continue
		}
		if(t.class||t.assignedStem!=null||!t.edges.length||t.edges.some(i=>edges.has(i))||t.lineIds.some(i=>occupied.has(i)))continue
		// Isolated open path with no contact to any other skeleton edge.
		const degree=new Map()
		for(const i of t.edges)for(const j of [g.edges[i].a,g.edges[i].b])degree.set(j,(degree.get(j)||0)+1)
		if([...degree].some(([j,d])=>d>2||g.nodes[j].degree!==d||g.nodes[j].masses.length)||[...degree.values()].filter(d=>d===1).length!==2)continue
		const connected=new Set([degree.keys().next().value])
		for(const j of connected)for(const i of t.edges){
			const {a,b}=g.edges[i]
			if(j===a||j===b)connected.add(j===a?b:a)
		}
		if(connected.size!==degree.size)continue
		const ink=points(t),lo=Math.min(...ink.map(U)),hi=Math.max(...ink.map(U))
		const targets=[]
		for(const h of heads.filter(h=>between(lo,h.u,hi)&&h.stems.some(s=>s.reciprocal))){
			const st=r.staves.find(s=>s.id===h.staff)
			if(!st||bars(h.staff).some(b=>lo<=b.U&&b.U<=hi))continue
			const head=point(r.heads.find(q=>q.id===h.id))
			const side=(p,row)=>Math.sign(V(p)-row.a-row.b*U(p))
			const dir=side(head,st.rows[0])
			if(!dir||!st.rows.every(row=>side(head,row)===dir&&ink.every(p=>side(p,row)===dir)))continue
			const neighbor=r.staves[r.staves.indexOf(st)+dir]
			if(neighbor&&!neighbor.rows.every(row=>ink.every(p=>side(p,row)===-dir)))continue
			targets.push(h.id)
			h.lines.push(t.id)
		}
		if(targets.length)lines.push({id:t.id,source:'isolated-path',priority:targets.length===1?targets[0]:null,targets,unassigned:true})
	}
	const stems=r.stems.map(s=>{
		const members=heads.filter(h=>h.stems.some(q=>q.id===s.id&&q.reciprocal))
		const conflicts=heads.filter(h=>h.stems.some(q=>q.id===s.id&&!q.reciprocal)).map(h=>h.id)
		const group=unique(r.beams.filter(b=>s.beams.includes(b.id)&&b.stems.includes(s.id)).flatMap(b=>b.stems))
		return {id:s.id,staff:s.staff,group,heads:members.map(h=>h.id),conflicts,seekHead:!members.length}
	})
	return {heads,stems,signs,lines,dots}
}
module.exports={context}
