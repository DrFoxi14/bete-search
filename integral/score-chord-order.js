'use strict'
// Compare the two sites in the coordinates of every staff row. If the
// order changes with the chosen row, the observation is ambiguous.
function order(a,b,rows,frame){
	const {n,d}=frame
	const side=(p,row)=>p.x*n[0]+p.y*n[1]-row.a-row.b*(p.x*d[0]+p.y*d[1])
	const signs=new Set(rows.map(t=>Math.sign(side(a,t)-side(b,t))))
	return signs.size===1?[...signs][0]:0
}
// All admissible strictly increasing assignments, represented by
// forward/backward reachability. Retain the unrestricted input separately.
function solve(domains){
	const forward=domains.map(xs=>xs.slice()),backward=domains.map(xs=>xs.slice())
	for(let i=1;i<domains.length;i++)
		forward[i]=forward[i].filter(x=>forward[i-1].some(v=>v<x))
	for(let i=domains.length-2;i>=0;i--)
		backward[i]=backward[i].filter(x=>backward[i+1].some(v=>v>x))
	const values=forward.map((xs,i)=>xs.filter(x=>backward[i].includes(x)))
	if(values.some(xs=>!xs.length))return {conflict:true}
	const pairs=[]
	for(let i=0;i<values.length;i++)for(let j=i+1;j<values.length;j++){
		const deltas=new Set()
		for(const a of values[i]){
			let reachable=[a]
			for(let k=i+1;k<=j;k++)reachable=values[k].filter(x=>reachable.some(v=>v<x))
			for(const b of reachable)deltas.add(b-a)
		}
		pairs.push({i,j,deltas:[...deltas].sort((a,b)=>a-b)})
	}
	return {values,pairs,conflict:false}
}
function review(r,position){
	const byId=new Map(position.heads.map(t=>[t.head,t])),groups=[]
	for(const s of r.stems){
		if(s.heads.length<2)continue
		const hs=r.heads.filter(h=>s.heads.includes(h.id))
		if(hs.length!==s.heads.length||hs.some(h=>!h.stems.includes(s.id)||h.staff!==hs[0].staff))continue
		const st=r.staves.find(t=>t.id===hs[0].staff)
		if(!st?.rows.length)continue
		const notes=hs.filter(h=>byId.get(h.id)?.staff===h.staff)
		if(notes.length<2)continue
		const compare=(a,b)=>order(a,b,st.rows,r.frame)
		notes.sort(compare)
		if(notes.some((a,i)=>notes.slice(i+1).some(b=>compare(a,b)!==-1)))continue
		const heads=notes.map(t=>t.id),domains=heads.map(i=>byId.get(i).indices)
		groups.push({stem:s.id,staff:st.id,heads,partial:hs.length!==notes.length,...solve(domains)})
	}
	return {groups,conditional:true,reconstructed:false,assumptions:['same-chord','distinct-ordered-steps']}
}
module.exports={order,solve,review}
