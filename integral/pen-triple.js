'use strict'
const {islands}=require('./ink-forks')
const dot=(p,d)=>p[0]*d[0]+p[1]*d[1]
function witnesses(r,im){
	const {d,n}=r.frame,groups=[]
	for(const b of r.beams){
		if(b.stems.length!==3||new Set(b.stems).size!==3)continue
		const stems=b.stems.map(i=>r.stems.find(s=>s.id===i))
		if(stems.some(s=>!s?.heads.length||!s.headPoint||!s.freePoint||s.staff!==stems[0].staff||!s.beams.includes(b.id)))continue
		const staff=stems[0].staff,idx=r.staves.findIndex(t=>t.id===staff)
		if(idx<0)continue
		const us=stems.map(s=>dot(s.headPoint,d)),vs=stems.map(s=>dot(s.headPoint,n))
		const up=stems.every((s,i)=>vs[i]<dot(s.freePoint,n))
		if(!up&&!stems.every((s,i)=>vs[i]>dot(s.freePoint,n)))continue
		const boundary=r.staves[idx+(up?-1:1)]?.rows.at(up?-1:0)
		const inside=q=>{
			if(q.lo<=Math.min(...us)||q.hi>=Math.max(...us))return false
			if(up?q.bottom>=Math.min(...vs):q.top<=Math.max(...vs))return false
			return !boundary||[q.lo,q.hi].every(u=>up?q.top>boundary.a+boundary.b*u:q.bottom<boundary.a+boundary.b*u)
		}
		groups.push({beam:b.id,staff,stems:b.stems,inside})
	}
	if(!groups.length)return []
	const marks=islands(im,r.frame,groups.map(t=>t.inside)),out=[]
	for(const mark of marks){
		const first=mark.cuts.find(t=>t.before===3&&t.after===1)
		if(!first)continue
		const last=mark.cuts.slice(mark.cuts.indexOf(first)+1).find(t=>t.before===1&&t.after===2)
		if(!last)continue
		for(const {inside,...g} of groups)if(inside(mark)){
			const neighbors=marks.filter(q=>q!==mark&&inside(q)&&q.bottom>=mark.top&&q.top<=mark.bottom).map(t=>t.k)
			out.push({...g,pixel:mark.k,holes:mark.holes,neighbors,first,last})
		}
	}
	return out
}
module.exports={witnesses}
