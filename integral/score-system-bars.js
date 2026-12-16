'use strict'
const {candidates}=require('./pen-bar-system')
const {local}=require('./score-local')
function project(r,links){
	const barlines=r.barlines.map(b=>{
		const extra=links.filter(t=>t.bar===b.id)
		if(!extra.length)return b
		const staves=r.staves.filter(s=>b.staves.includes(s.id)||extra.some(t=>t.staff===s.id))
		const u={...b.u}
		for(const s of staves)if(!b.staves.includes(s.id))u[s.id]=(b.U-s.U0)/s.S
		return {...b,staves:staves.map(s=>s.id),u,multi:true,hypothesis:true}
	})
	return {...r,barlines}
}
// Only the parallel staves between the same two bars vote on a
// duration. Retain every common total of the other staves.
function conflicts(model){
	const out=[]
	for(const {ids,ticks} of model.parallel){
		if(ticks.length||ids.length<2)continue
		const requests=[]
		for(const id of ids){
			const others=ids.filter(i=>i!==id),side=model.sides[id]
			const targets=new Set(model.sides[others[0]].options.map(o=>o.ticks))
			for(const target of targets){
				const witnesses=others.map(i=>({side:i,option:model.sides[i].options.findIndex(o=>o.ticks===target)}))
				if(witnesses.some(t=>t.option<0))continue
				const deltas=side.options.map(o=>String(BigInt(target)-BigInt(o.ticks)))
				requests.push({id,staff:side.staff,target,witnesses,deltas})
			}
		}
		out.push({bars:model.sides[ids[0]].bars,ids,requests})
	}
	return out
}
function systemBars(input,im,m){
	const links=candidates(input,im)
	const r=project(input.relations,links),model=local(r,m)
	model.assumptions.push('continuous-carriers-extend-boundaries')
	return {links,model,flagTrial:require('./score-flag-trial').flagTrial(r,m),conflicts:conflicts(model),conditional:true,reconstructed:false}
}
module.exports={project,systemBars,conflicts}
