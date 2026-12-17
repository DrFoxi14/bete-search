'use strict'
const {candidates}=require('./pen-chord-rings')
function review(input,im,m){
	const {relations:r,res:{graph:g}}=input,claims=[]
	const U=(x,y)=>x*r.frame.d[0]+y*r.frame.d[1]
	const V=(x,y)=>x*r.frame.n[0]+y*r.frame.n[1]
	for(const q of candidates(input,im)){
		const staff=r.staves.find(t=>t.id===q.staff)
		const v=m.vars.find(t=>t.kind==='stem'&&t.ref===q.stem)
		if(!staff||v?.heads.length!==1||v.heads[0]!==q.anchor)continue
		const parts=q.parts.map(p=>{
			const face=g.faces[p.face]
			const spaces=staff.rows.slice(1).flatMap((b,i)=>{
				const a=staff.rows[i]
				return face.runs.every(([y,l,z])=>[l,z].every(x=>a.a+a.b*U(x,y)<V(x,y)&&V(x,y)<b.a+b.b*U(x,y)))?[i]:[]
			})
			return {...p,space:spaces.length===1?spaces[0]:null}
		})
		const readings=v.retained.flatMap(i=>{
			const c=v.choices[i]
			if(!c.hollow||c.count||c.flag||c.unlinked)return []
			return [{choice:i,ticks:c.ticks,dots:c.d}]
		})
		claims.push({...q,parts,unit:m.unit,readings,unassigned:true,duration:null})
	}
	return {conditional:true,reconstructed:false,claims}
}
function project(base,trial){
	const r=base.relations,heads=r.heads.slice(),stems=r.stems.slice(),headStem=r.links.headStem.slice()
	for(const q of trial.claims){
		const si=stems.findIndex(s=>s.id===q.stem),s=stems[si]
		const hi=heads.findIndex(h=>h.id===q.anchor)
		if(hi<0||s?.heads.length!==1||s.heads[0]!==q.anchor)throw Error('Stale chord anchor')
		heads[hi]={...heads[hi],duration:null}
		const ids=[q.anchor]
		for(const p of q.parts){
			const id=1+Math.max(...heads.map(h=>h.id))
			ids.push(id)
			heads.push({id,x:p.x,y:p.y,staff:q.staff,stems:[s.id],size:[0,0],hollow:true,
				duration:null,pos:null,hypothesis:true,source:'pen-chord-rings',alternatives:[]})
			headStem.push({headId:id,stemId:s.id,hollow:true,hypothesis:true,contact:'ring'})
		}
		stems[si]={...s,heads:ids,hypothesis:true}
	}
	return {...base,relations:{...r,heads,stems,links:{...r.links,headStem}}}
}
module.exports={review,project}
