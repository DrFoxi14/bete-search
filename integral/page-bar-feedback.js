'use strict'
const {connection}=require('./pen-beam-owner')
// Follow an existing beam to another identified stem tip. Never grow the
// beam in order to obtain the requested duration.
function review(input,report,im){
	const {relations:r,res:{graph:g}}=input,observations=[]
	for(const {staff,requests} of report.tracks)for(const {index,inspect} of requests){
		const ids=new Set(inspect.checks.filter(t=>t.kind==='stem'&&BigInt(t.required)>0n&&
			BigInt(t.required)*2n===BigInt(t.from)).map(t=>t.ref))
		for(const id of ids){
			const s=r.stems.find(t=>t.id===id&&t.staff===staff)
			if(!s?.heads.length||!s.freePoint)continue
			for(const beam of r.beams){
				if(s.beams.includes(beam.id)||beam.stems.includes(id))continue
				const paths=[]
				for(const j of beam.stems){
					const peer=r.stems.find(t=>t.id===j&&t.staff===staff&&t.beams.includes(beam.id))
					if(!peer?.heads.length)continue
					const edges=connection(g,beam,s,peer,im)
					if(edges?.length)paths.push({peer:j,edges})
				}
				if(!paths.length)continue
				const rows=r.staves.find(t=>t.id===staff).rows
				const shared=[...new Set(paths.flatMap(p=>p.edges))].filter(i=>rows.some(t=>t.lineIds.some(k=>g.edges[i].lineIds.includes(k))))
				observations.push({staff,index,stem:id,beam:beam.id,paths,shared,assigned:false})
			}
		}
	}
	return {conditional:true,reconstructed:false,observations}
}
function fromPage({graph,review:page},im){
	return review(require('./score-review-graph').project(graph,page,im),page.barWindows,im)
}
module.exports={review,fromPage}
