'use strict'
const {candidates}=require('./pen-crossing-loop')
function crossingReview(input,im,m){
	const branches=[]
	for(const proof of candidates(input,im)){
		const v=m.vars.find(q=>q.kind==='stem'&&q.ref===proof.stem&&q.heads.length===1&&q.heads[0]===proof.terminal)
		if(!v)continue
		const alternatives=[]
		for(const index of v.retained){
			const c=v.choices[index]
			for(const dot of [false,true]){
				const duration=BigInt(m.unit)*(dot?6n:4n)
				alternatives.push({index,loop:{head:proof.head,dot,ticks:String(duration)},
					terminal:{head:proof.terminal,ticks:c.ticks,dots:c.d}})
			}
		}
		if(alternatives.length)branches.push({proof,alternatives,unit:m.unit})
	}
	return {conditional:true,reconstructed:false,assumptions:['independent-stemless-loop','whole-note','optional-ray-dot'],branches}
}
module.exports={crossingReview}
