'use strict'
const {pixels}=require('./gap-mass')
const {sampled}=require('./anchor-cycle')
const {positions}=require('./pen-position')
const {domain,intervals}=require('./score-position')

// A row can have several primitives on either side of a junction. Keep
// the actual ink samples that bracket the head in reading order.
function bracket(row,lines,lo,hi){
	let left,right
	for(const id of row.lineIds){
		const range=lines.get(id)
		if(!range)continue
		if(range.left.u<lo)left??=range.left
		if(range.right.u>hi)right??=range.right
		if(left&&right)return [left,right]
	}
}
function review(input,im){
	const {relations:r,res:{graph:g,lines}}=input,{d,n}=r.frame
	const U=([x,y])=>x*d[0]+y*d[1],V=([x,y])=>x*n[0]+y*n[1]
	const ink=([x,y])=>{
		const i=Math.round(x),j=Math.round(y)
		return i>=0&&i<im.width&&j>=0&&j<im.height&&!!im.v[j*im.width+i]
	}
	const ids=new Set(r.staves.flatMap(t=>t.rows.flatMap(row=>row.lineIds)))
	const ranges=new Map()
	for(const l of lines){
		if(!ids.has(l.id))continue
		let left,right
		for(const p of l.points)if(ink(p)){
			const u=U(p)
			if(!left||u<left.u)left={id:l.id,u,p}
			if(!right||u>right.u)right={id:l.id,u,p}
		}
		if(left)ranges.set(l.id,{left,right})
	}
	const byY=new Map(),owned=new Map()
	for(const h of r.heads){
		const y=Math.round(h.y)
		if(!byY.has(y))byY.set(y,[])
		byY.get(y).push(h)
	}
	for(const m of g.masses){
		const contacts=new Set()
		for(const [y,x,z] of m.runs)for(const h of byY.get(y)||[]){
			if(x<=Math.round(h.x)&&Math.round(h.x)<=z)contacts.add(h)
		}
		for(const h of contacts)owned.set(h,contacts.size===1&&!owned.has(h)?m:null)
	}
	const prior=positions(input,im),heads=[]
	for(const h of r.heads){
		const staff=r.staves.find(t=>t.id===h.staff)
		if(!staff)continue
		const base=prior.filter(t=>t.head===h.id&&t.staff===h.staff)
		const indices=domain(base,!!h.hypothesis||!!h.split)
		const m=owned.get(h)
		const branch=h.source==='chord-row-continuation'&&h.proof?.via==='leaf'?h.proof.branch:null
		const pts=m?pixels(m):branch!==null?sampled(g.edges[branch]).points:[]
		let space
		if(pts.length&&pts.every(ink)&&!h.split&&(!m||m.x===h.x&&m.y===h.y)){
			let lo=Infinity,hi=-Infinity
			for(const p of pts){lo=Math.min(lo,U(p));hi=Math.max(hi,U(p))}
			const rows=staff.rows.map(row=>{
				const above=pts.every(p=>V(p)<row.a+row.b*U(p))
				const below=pts.every(p=>V(p)>row.a+row.b*U(p))
				const through=m?.through.some(pair=>pair.every(j=>g.edges[j].lineIds.some(i=>row.lineIds.includes(i))))
				return {above,below,through,sides:bracket(row,ranges,lo,hi)}
			})
			for(let i=0;i+1<rows.length;i++){
				const a=rows[i],b=rows[i+1]
				if(!a.sides||!b.sides||a.through||b.through)continue
				if(!rows.every((t,j)=>j<=i?t.below:t.above))continue
				if(indices.length&&!indices.includes(2*i+1))continue
				space={row:i,sides:[a.sides,b.sides],...(m?{mass:m.id}:{branch})}
			}
		}
		if(indices.length||space)heads.push({head:h.id,staff:h.staff,indices:space?[2*space.row+1]:indices,
			...(space?{space}:{}),support:base,unassigned:true})
	}
	const byId=new Map(heads.map(t=>[t.head,t]))
	const chords=[]
	for(const s of r.stems){
		const notes=r.heads.filter(h=>s.heads.includes(h.id)&&h.stems.includes(s.id)&&byId.has(h.id))
		for(const [i,a] of notes.entries())for(const b of notes.slice(i+1)){
			if(a.staff!==b.staff)continue
			const deltas=intervals(byId.get(a.id).indices,byId.get(b.id).indices)
			chords.push({stem:s.id,staff:a.staff,heads:[a.id,b.id],deltas})
		}
	}
	return {heads,chords,conditional:true,reconstructed:false,
		assumptions:['correct-head-ownership','complete-core-or-adjacent-row','no-ledger-extension']}
}
module.exports={review,bracket}
