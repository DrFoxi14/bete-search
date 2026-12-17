'use strict'
const {terminal}=require('./row-terminal')
const {witness}=require('./row-ports')
const {pixels}=require('./gap-mass')
const {review:order}=require('./score-chord-order')

// Restrict the witness to the connected samples of a single observed row
// inside this mass, starting at the head site. Never bridge absent pixels.
function crossing(line,site,core,im,d){
	const w=im.width,key=([x,y])=>Math.round(x)+w*Math.round(y)
	const samples=new Map()
	for(const p of line.points){
		const k=key(p)
		if(core.has(k)&&im.v[k])samples.set(k,p)
	}
	const start=key(site)
	if(!samples.has(start))return
	const seen=new Set([start])
	for(const k of seen)for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
		if(k%w+i<0||k%w+i>=w)continue
		const next=k+i+j*w
		if(samples.has(next))seen.add(next)
	}
	const points=[...seen].map(k=>samples.get(k))
	const u=p=>p[0]*d[0]+p[1]*d[1],origin=u(samples.get(start))
	if(!points.some(p=>u(p)<origin)||!points.some(p=>u(p)>origin))return
	return {line:line.id,points:points.sort((a,b)=>u(a)-u(b))}
}
function review(input,im,prior,paper){
	const {relations:r,res:{graph:g,lines}}=input,{d,n}=r.frame
	const byId=new Map(lines.map(l=>[l.id,l])),notes=new Map(r.heads.map(h=>[h.id,h]))
	const heads=new Map(prior.heads.map(h=>[h.head,h]))
	const apply=p=>heads.set(p.head,{head:p.head,staff:p.staff,indices:[p.index],unassigned:true})
	for(const p of paper.proposals)apply(p)
	const proposals=[],conflicts=[]
	for(const t of prior.heads){
		const h=notes.get(t.head)
		if(!h||h.hollow||h.staff!==t.staff||t.support.length!==1)continue
		const [b]=t.support
		if(b.kind!=='line')continue
		const m=g.masses[b.mass],row=r.staves.find(s=>s.id===t.staff)?.rows[b.row]
		if(!row||!m||m.x!==h.x||m.y!==h.y)continue
		const pts=pixels(m),core=new Set(pts.map(([x,y])=>y*im.width+x))
		if(pts.some(([x,y])=>!im.v[y*im.width+x]))continue
		const side=({x,y})=>x*n[0]+y*n[1]-row.a-row.b*(x*d[0]+y*d[1])
		const lobes=m.lobes.filter(l=>core.has(l.x+im.width*l.y))
		const split=b.split&&lobes.some(l=>side(l)<0)&&lobes.some(l=>side(l)>0)
		const paths=[]
		for(const p of b.ports){
			const line=byId.get(p.id)
			if(!line||!p.contact||!row.lineIds.includes(p.id))continue
			const path=crossing(line,[h.x,h.y],core,im,d)
			if(path)paths.push(path)
		}
		const end=!split&&paths.length?terminal(input,h,m,b,im):null
		if(!split&&!end)continue
		const interlaced=paths.length?null:witness(g,r.frame,row,m,h,b,core,im)
		if(!paths.length&&!interlaced)continue
		const proof={head:h.id,staff:h.staff,index:2*b.row,mass:m.id,paths,end,interlaced,lobes:lobes.map(({x,y})=>[x,y])}
		if(!t.indices.includes(proof.index))conflicts.push(proof)
		else{proposals.push(proof);apply(proof)}
	}
	return {proposals,conflicts,conditional:true,reconstructed:false,
		assumptions:['correct-filled-head-ownership','site-on-row-or-interleaved-ports','correct-stem-end-when-terminal'],
		chordOrder:order(r,{heads:[...heads.values()]})}
}
module.exports={review,crossing}
