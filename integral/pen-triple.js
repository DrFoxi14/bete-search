'use strict'
const {through}=require('./ink-through')
const {islands,holes}=require('./ink-forks')
const dot=(p,d)=>p[0]*d[0]+p[1]*d[1]
// Include a neighboring component straddling a group boundary, even
// when that component itself cannot be contained in this group's span.
// A bracket spanning the sign is not a side neighbor.
function context(mark,all,lo,hi){
	const adjacent=all.filter(q=>q.hi>=lo&&q.lo<=hi&&q.bottom>=mark.top&&q.top<=mark.bottom)
	const left=adjacent.filter(q=>q.hi<mark.lo),right=adjacent.filter(q=>q.lo>mark.hi)
	return [...left,...right].filter(q=>(left.length&&right.length)||(q.top<=mark.top&&q.bottom>=mark.bottom)).map(t=>t.k)
}
function witnesses(r,im,lines=[]){
	const {d,n}=r.frame,groups=[],shared=[]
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
		const outer=r.staves[idx].rows.at(up?0:-1)
		const flank=r.staves[idx].rows.at(up?1:-2)
		const line=t=>u=>t.a+t.b*u
		const end=up?Math.min(...vs):Math.max(...vs)
		const edge=u=>up?Math.min(end,line(flank)(u)):Math.max(end,line(flank)(u))
		const corner=n.map((v,i)=>(up?v<0:v>0)?(i?im.height:im.width)*v:0)
		const far=boundary?line(boundary):()=>corner[0]+corner[1]
		if(us.every(u=>up?line(outer)(u)<end:line(outer)(u)>end)){
			const xy=k=>[k%im.width,Math.floor(k/im.width)]
			const side=k=>dot(xy(k),n)-line(outer)(dot(xy(k),d))
			const samples=lines.filter(t=>outer.lineIds.includes(t.id)).flatMap(t=>t.points)
			const used=new Set()
			for(const {keys,arms,first,last,ordered} of through(im,r.frame,Math.min(...us),Math.max(...us),up?far:edge,up?edge:far)){
				if(!ordered&&side(arms[0])*side(arms[1])>=0)continue
				const ports=samples.filter(([x,y])=>keys.has(Math.round(x)+Math.round(y)*im.width))
				const before=ports.find(p=>dot(p,d)<Math.min(...arms.map(k=>dot(xy(k),d))))
				const after=ports.find(p=>dot(p,d)>dot(xy(last.to),d))
				if(!before||!after)continue
				arms.sort((a,b)=>side(a)-side(b))
				if(used.has(arms.join()))continue
				used.add(arms.join())
				shared.push({beam:b.id,staff,stems:b.stems,neighbors:[],pixel:arms[0],arms,ordered,ports:[before,after],
					holes:holes([...keys],im.width),first,last})
			}
		}
		groups.push({beam:b.id,staff,stems:b.stems,inside,us})
	}
	if(!groups.length)return []
	const all=[],marks=islands(im,r.frame,groups.map(t=>t.inside),all),out=[]
	for(const mark of marks){
		const first=mark.cuts.find(t=>t.before===3&&t.after===1)
		if(!first)continue
		const last=mark.cuts.slice(mark.cuts.indexOf(first)+1).find(t=>t.before===1&&t.after===2)
		if(!last)continue
		for(const {inside,us,...g} of groups)if(inside(mark)){
			const neighbors=marks.filter(q=>q!==mark&&inside(q)&&q.bottom>=mark.top&&q.top<=mark.bottom).map(t=>t.k)
			const flank=context(mark,all,Math.min(...us),Math.max(...us))
			out.push({...g,pixel:mark.k,holes:mark.holes,neighbors:[...new Set([...neighbors,...flank])],first,last})
		}
	}
	return out.concat(shared)
}
module.exports={witnesses,context}
