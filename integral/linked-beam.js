'use strict'
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
// A terminal hook, a shaft, a beam connector and the staff meet
// at one junction. Follow the connector back to the other shaft.
function linkedBeams({g,raw,rows,free,edges,others},im){
	const out=[]
	const next=(i,prev)=>others(i).filter(k=>k!==prev)
	for(const [carrier,es] of edges){
		if(!free(carrier))continue
		const vertices=new Set(es.flatMap(ends))
		for(const v of vertices){
			const star=es.filter(e=>ends(e).includes(v))
			if(star.length!==g.nodes[v].degree||star.some(e=>e.lineIds.length!==2))continue
			const arms=star.map(e=>e.lineIds.find(i=>i!==carrier))
			const staff=arms.filter(i=>rows.has(i))
			const hooks=arms.filter(i=>free(i)&&edges.get(i).length===1&&ends(edges.get(i)[0]).some(j=>g.nodes[j].degree===1))
			if(staff.length!==1||hooks.length!==1)continue
			const shafts=arms.filter(i=>free(i)&&!hooks.includes(i))
			if(shafts.length!==2)continue
			for(const link of shafts){
				const y=shafts.find(i=>i!==link)
				const main=next(link,carrier)
				if(main.length!==1||!edges.get(link).some(e=>e.lineIds.includes(main[0])&&e.lineIds.some(k=>rows.get(k)===rows.get(staff[0]))))continue
				const [beam]=main,far=next(beam,link)
				if(far.length!==1)continue
				const [x]=far
				if(!edges.get(beam).some(e=>e.lineIds.includes(x)&&e.lineIds.some(k=>rows.get(k)===rows.get(staff[0]))))continue
				const left=next(x,beam),right=next(y,carrier)
				if(left.length!==1||right.length!==1)continue
				const ids=[carrier,link,beam,x,y,...hooks,...left,...right]
				if(new Set(ids).size!==ids.length||!ids.every(i=>supported(edges.get(i),g.nodes,im)))continue
				const xy=[left[0],right[0]].map(i=>{const pts=raw.get(i).points;return pts[pts.length>>1].map(Math.round)})
				if(!xy.every(([u,v])=>im.v[v*im.width+u]))continue
				out.push({staff:Number(rows.get(staff[0]).split('/')[0]),carrier,link,lines:[x,y],xy,beams:[beam,...hooks]})
			}
		}
	}
	return out
}
module.exports={linkedBeams}
