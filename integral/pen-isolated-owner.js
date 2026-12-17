'use strict'
const only=a=>a.length===1?a[0]:undefined
// Dual connectivity: diagonal ink joins, white regions use shared sides.
function contains(ink,center,im){
	if(ink.has(center))return true
	if(im.v[center])return false
	const w=im.width,white=new Set([center])
	let lo=w,hi=0,top=im.height,bottom=0
	for(const k of ink){
		lo=Math.min(lo,k%w)
		hi=Math.max(hi,k%w)
		top=Math.min(top,Math.floor(k/w))
		bottom=Math.max(bottom,Math.floor(k/w))
	}
	for(const k of white){
		const x=k%w,y=Math.floor(k/w)
		if(x<=lo||x>=hi||y<=top||y>=bottom)return false
		for(const j of [k-1,k+1,k-w,k+w]){
			if(ink.has(j))continue
			if(im.v[j])return false
			white.add(j)
		}
	}
	return true
}
function candidates({relations:r,res},im){
	const {width:w,height:h,v}=im,out=[]
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const V=([x,y])=>x*r.frame.n[0]+y*r.frame.n[1]
	const at=(row,u)=>row.a+row.b*u
	for(const s of r.stems){
		const head=r.heads.find(t=>t.id===only(s.heads))
		if(!head||head.staff==null||head.staff===s.staff||only(head.stems)!==s.id||s.beams.length)continue
		if(!s.freePoint||!s.headPoint||!s.lineIds.length)continue
		if(r.links.accidentalHead.some(t=>t.head===head.id||t.headId===head.id))continue
		if(r.unexplained.some(t=>t.ledgerHeads?.includes(head.id)))continue
		if(r.beams.some(t=>t.stems.includes(s.id)))continue
		const signals=r.signals.filter(t=>t.stems?.includes(s.id)||t.heads?.includes(head.id))
		if(signals.some(t=>t.heads?.some(i=>i!==head.id)||t.stems?.some(i=>i!==s.id)||t.kind==='steag-ambiguu'))continue
		const center=[head.x,head.y],u=U(center)
		const staves=r.staves.filter(t=>t.U0<u&&u<t.U1).sort((a,b)=>at(a.rows[0],u)-at(b.rows[0],u))
		const i=staves.findIndex(t=>t.id===head.staff),j=staves.findIndex(t=>t.id===s.staff)
		if(i<0||j<0||Math.abs(i-j)!==1)continue
		const top=staves[Math.min(i,j)],bottom=staves[Math.max(i,j)]
		const inside=p=>[top,bottom].every(t=>t.U0<U(p)&&U(p)<t.U1)&&
			at(top.rows.at(-1),U(p))<V(p)&&V(p)<at(bottom.rows[0],U(p))
		if(![center,s.headPoint,s.freePoint].every(inside))continue
		const index=([x,y])=>Math.round(x)+w*Math.round(y)
		const seed=index(s.headPoint)
		if(!v[seed])continue
		const ink=new Set([seed])
		let open=false
		for(const k of ink){
			const x=k%w,y=Math.floor(k/w)
			if(!x||!y||x>=w-1||y>=h-1||!inside([x,y])){
				open=true
				break
			}
			for(const a of [-1,0,1])for(const b of [-1,0,1]){
				const next=k+a+b*w
				if(v[next])ink.add(next)
			}
		}
		if(open||!ink.has(index(s.freePoint))||!contains(ink,index(center),im))continue
		const path=res.graph.edges.filter(e=>e.lineIds.some(id=>s.lineIds.includes(id)))
		if(!path.length||path.some(e=>!e.points.every(p=>ink.has(index(p)))))continue
		const boundary=[top.rows.at(-1),bottom.rows[0]].flatMap(row=>row.lineIds)
		if(res.lines.some(l=>boundary.includes(l.id)&&l.points.some(p=>ink.has(index(p)))))continue
		out.push({head:head.id,stem:s.id,staves:[top.id,bottom.id],seed,ink:[...ink],edges:path.map(e=>e.id)})
	}
	return out
}
module.exports={candidates}
