'use strict'
module.exports=function bridges({flip,lines},{relations:{stems,beams,staves,barlines},res},im){
	const byId=new Map(res.lines.map(l=>[l.id,l]))
	const idx=(u,v)=>flip?v+u*im.width:u+v*im.width
	function run([x,y]){
		let u=Math.round(flip?y:x),v=Math.round(flip?x:y)
		if(u<0||v<0||u>=(flip?im.height:im.width)||v>=(flip?im.width:im.height)||!im.v[idx(u,v)])return -1
		while(v&&im.v[idx(u,v-1)])v--
		return idx(u,v)
	}
	const staff=new Set()
	for(const l of lines)for(let i=1,u=l[0];i<l.length;i+=2,u++)staff.add(idx(u,l[i]))
	const reserved=new Set([...stems,...beams,...barlines,...staves.flatMap(t=>t.rows)].flatMap(t=>t.lineIds))
	const owners=new Map()
	for(const s of stems)if(s.freePoint){
		for(const pt of [s.freePoint,...(byId.get(s.lineId)?.points||[])]){
			const r=run(pt)
			if(r===-1)continue
			if(!owners.has(r))owners.set(r,new Set())
			owners.get(r).add(s)
		}
	}
	const result=[]
	for(const l of res.lines)if(!reserved.has(l.id)){
		const samples=l.points.map(run).filter(k=>k!==-1)
		const touched=new Map()
		for(const [i,r] of samples.entries())for(const s of owners.get(r)||[]){
			if(!touched.has(s))touched.set(s,[])
			touched.get(s).push(i)
		}
		for(const [a,ai] of touched)for(const [b,bi] of touched){
			const left=ai.at(-1),right=bi[0]
			if(left>=right||!a.heads.length||!b.heads.length)continue
			for(const beam of beams.filter(t=>t.stems.includes(a.id)&&t.stems.includes(b.id))){
				if([...touched.keys()].some(s=>!beam.stems.includes(s.id)))continue
				const known=new Set(beam.lineIds.flatMap(id=>byId.get(id)?.points.map(run)||[]))
				const via=[...new Set(samples.slice(left+1,right).filter(r=>!known.has(r)&&!staff.has(r)))]
				if(via.length)result.push({line:l.id,stems:[a.id,b.id],beam:beam.id,first:samples[left],last:samples[right],via})
			}
		}
	}
	return result
}
