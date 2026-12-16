'use strict'
// Project complete chain solutions back to the incidence domains. The
// witness points to one supported side option in one feasible time vector.
// It is conditional on the inventory and the partitions of complete voices.
function project(model,v){
	const refs=new Map()
	for(const [chain,c] of v.timeline.chains.entries()){
		for(const [j,id] of c.ids.entries()){
			for(const [k,index] of v.systems[id].sides.entries()){
				const side=v.sides[index]
				for(const [i,variable] of side.ids.entries()){
					if(!refs.has(variable))refs.set(variable,{chain,choices:new Map()})
					const ref=refs.get(variable)
					if(ref.chain!==chain)throw Error('Variable split across chains')
					const seen=new Set(),prior=ref.choices.size
					for(const [vector,solution] of c.solutions.entries()){
						for(const option of solution.intervals[j].support[k]){
							const pick=side.options[option].picks[i]
							if(!model.vars[variable].retained.includes(pick))throw Error('Choice outside incidence domain')
							seen.add(pick)
							if(!ref.choices.has(pick))ref.choices.set(pick,{vector,system:id,side:index,option})
						}
					}
					if(seen.size!==ref.choices.size||prior&&seen.size!==prior)throw Error('Inconsistent support across intervals')
				}
			}
		}
	}
	const events=[]
	for(const [id,t] of model.vars.entries()){
		if(t.kind==='beam')continue
		const ref=refs.get(id)
		const support=ref?[...ref.choices].map(([pick,witness])=>({pick,witness})):[]
		const ticks=[...new Set(support.map(q=>t.choices[q.pick].ticks))]
		events.push({id,kind:t.kind,ref:t.ref,chain:ref?.chain??null,
			status:!ref?'outside':!support.length?'conflict':ticks.length===1?'fixed-under-assumptions':'ambiguous',
			ticks,support,retained:t.retained,duration:null})
	}
	return {unit:v.unit,scope:v.timeline.scope,assumptions:v.assumptions,conditional:true,reconstructed:false,events}
}
module.exports={project}
