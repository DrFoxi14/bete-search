'use strict'
const {evidence}=require('./beam-lanes')
const {sampled}=require('./anchor-cycle')
const {continuous}=require('./beam-sets')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const sorted=a=>[...a].sort((a,b)=>a-b)

// A four-leaf tree with a single contact on a ledger is not isolated.
// Keep the two competing readings. Neither implies a pitch or a duration.
function crosses(ctx,im){
	const {g,r}=ctx,{incident,byId}=evidence(ctx,im)
	const strokes=r.unexplained.filter(u=>u.kind==='trăsătură')
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const out=[]
	for(const [signal,t] of r.signals.entries()){
		if(t.kind!=='punct-ambiguu'||t.heads.length!==1||!t.items?.length||t.items.some(q=>q.kind!=='trăsătură'))continue
		const items=t.items.map(q=>strokes.find(u=>u.id===q.id))
		if(items.some(u=>!u||u.class))continue
		const edges=items.flatMap(u=>u.edges.map(i=>byId.get(i)))
		if(new Set(edges).size!==edges.length||edges.includes(undefined))continue
		if(strokes.some(u=>!items.includes(u)&&u.edges.some(i=>edges.includes(byId.get(i)))))continue
		if(r.signals.some(q=>q!==t&&q.items?.some(i=>i.kind==='trăsătură'&&items.some(u=>u.id===i.id))))continue
		const vertices=[...new Set(edges.flatMap(ends))]
		const roots=vertices.filter(v=>incident[v].length===4)
		const forks=vertices.filter(v=>incident[v].length===3)
		const tips=vertices.filter(v=>incident[v].length===1)
		if(roots.length!==1||forks.length!==1||tips.length!==4||vertices.length!==6||edges.length!==5)continue
		const [root]=roots,[fork]=forks
		if(vertices.some(v=>g.nodes[v].masses.length)||!incident[root].every(e=>edges.includes(e)))continue
		if(!incident[root].some(e=>other(e,root)===fork)||!tips.every(v=>[root,fork].includes(other(incident[v][0],v))))continue
		const external=incident[fork].filter(e=>!edges.includes(e))
		if(external.length!==1)continue
		const [contact]=external,port=other(contact,fork)
		const lines=strokes.filter(u=>u.edges.includes(contact.id))
		if(lines.length!==1)continue
		const [line]=lines
		if(line.class!=='linie-suplimentară'||line.ledgerHeads?.length!==1||line.edges.length!==2)continue
		const head=r.heads.find(h=>h.id===line.ledgerHeads[0]),prior=r.heads.find(h=>h.id===t.heads[0])
		if(!head||!prior||head.staff!==prior.staff||head.stems.length!==1||!(U(prior)<U(g.nodes[root])&&U(g.nodes[root])<U(head)))continue
		if(!r.links.headStem.some(q=>q.headId===head.id&&q.stemId===head.stems[0]))continue
		if(r.barlines.some(b=>b.staves.includes(head.staff)&&U(prior)<b.U&&b.U<U(head)))continue
		const masses=g.nodes[port].masses.map(i=>g.masses[i]).filter(m=>m.runs.some(([y,l,z])=>y===Math.round(head.y)&&l<=Math.round(head.x)&&Math.round(head.x)<=z))
		if(masses.length!==1)continue
		const [mass]=masses,arm=byId.get(line.edges.find(i=>i!==contact.id))
		if(!arm||!ends(arm).some(v=>v!==port&&mass.nodes.includes(v)))continue
		if(!continuous([...edges,contact].map(sampled),g.nodes,im)||!continuous([sampled(arm)],g.nodes,im))continue
		out.push({signal,root,fork,edges:sorted(edges.map(e=>e.id)),line:line.id,contact:contact.id,arm:arm.id,head:head.id,stem:head.stems[0],mass:mass.id})
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.head===q.head||p.root===q.root)))
}
module.exports={crosses}
