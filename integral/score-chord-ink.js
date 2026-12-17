'use strict'
const {search,intervenes}=require('./chord-ink-search')
const {arms}=require('./score-loop-arms')
const {cells}=require('./score-grid-profile')
const {pixels}=require('./gap-mass')
const {decode,rim}=require('./ink-paper-circuits')
const overlap=(a,b)=>a.edges.some(i=>b.edges.includes(i))||a.masses.some(i=>b.masses.includes(i))
function review(input,encoded,im){
	const {relations:r,res:{graph:g}}=input,w=im.width
	const {base,extra}=search(input,encoded,w,im)
	const profile=cells(input,im).filter(t=>!t.via.length)
	const refs=profile.filter(t=>t.signs.length===1&&['diez','becar','bemol'].includes(t.signs[0].kind)&&
		r.links.accidentalHead.some(u=>u.symbol===t.signs[0].id))
	const at=g.nodes.map(()=>[]),open=[]
	for(const e of g.edges)for(const v of [e.a,e.b])at[v].push(e)
	const {d}=r.frame,U=p=>p.x*d[0]+p.y*d[1]
	for(const q of extra){
		if(r.links.accidentalHead.some(t=>t.head===q.head))continue
		if(base.some(t=>t.head!==q.head&&q.faces.includes(t.face))||
			extra.some(t=>t.head!==q.head&&t.faces.some(i=>q.faces.includes(i))))continue
		const faces=q.faces.map(i=>g.faces[i])
		const staff=r.staves.find(t=>t.id===q.staff)
		const rows=new Set(staff.rows.flatMap(y=>y.lineIds))
		const options=[]
		const loop=arms(g,at,faces,r.frame,rows,im)
		if(loop)options.push(loop)
		for(const p of profile.filter(t=>!t.signs.length&&q.faces.includes(t.face))){
			const sources=refs.filter(t=>!overlap(t,p))
			if(sources.some(t=>t.signs[0].kind!=='diez'))continue
			const independent=(a,b)=>a.signs[0].id!==b.signs[0].id&&!overlap(a,b)
			const a=sources.find(t=>sources.some(u=>independent(t,u)))
			if(!a)continue
			const b=sources.find(t=>independent(a,t))
			options.push({edges:p.edges,masses:p.masses,tips:p.tips,face:p.face,kind:'diez',sources:[a.signs[0].id,b.signs[0].id]})
		}
		if(!options.length)continue
		const h=r.heads.find(t=>t.id===q.head)
		for(const body of options){
			if(r.symbols.some(s=>s.edges?.some(i=>body.edges.includes(i))||s.masses?.some(i=>body.masses.includes(i))))continue
			const pts=body.edges.flatMap(i=>g.edges[i].points).concat(body.masses.flatMap(i=>pixels(g.masses[i])))
			let lo=Infinity,hi=-Infinity
			for(const [x,y] of pts){lo=Math.min(lo,U({x,y}));hi=Math.max(hi,U({x,y}))}
			if(hi>=U(h)||!r.heads.some(t=>t.staff===q.staff&&U(t)<lo))continue
			if(r.barlines.some(t=>t.staves.includes(q.staff)&&intervenes(t,U,lo,U(h))))continue
			if(!faces.every(f=>{
				const path=decode(encoded[f.id].loops.find(t=>t.outer),w)
				return rim(path,w).every(k=>im.v[k])&&path.sides.every(s=>!im.v[Math.floor(s/4)])
			}))continue
			open.push({...body,...q})
		}
	}
	const claims=[]
	for(const q of open){
		const peers=open.filter(t=>t.head===q.head)
		if(!peers.every(t=>t.kind===q.kind&&q.edges.every(i=>t.edges.includes(i))&&q.masses.every(i=>t.masses.includes(i))))continue
		if(open.some(t=>t.head!==q.head&&overlap(t,q)))continue
		if(!claims.some(t=>t.head===q.head))claims.push(q)
	}
	claims.push(...require('./score-direct-ports').supplement(input,encoded,im,at,refs,base,extra,claims))
	return {claims,conditional:true,reconstructed:false}
}
function project(input,trial){
	return require('./score-loop-arms').project(input,trial,'chord-ink')
}
module.exports={review,project}
