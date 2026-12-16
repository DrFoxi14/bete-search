'use strict'
// Distinguish an exclusion due to the closed graph from one supported
// independently of synchrony. No unlinked beam becomes a physical edge.
function evidence(closed,open){
	const states=new Map()
	for(const c of closed.components)for(const [i,id] of c.ids.entries()){
		states.set(id,{solvable:c.witnesses.length>0,indices:c.support[i]})
	}
	return open.vars.flatMap((v,id)=>{
		if(v.kind!=='stem')return []
		const old=closed.vars[id],state=states.get(id)
		if(old.kind!==v.kind||old.ref!==v.ref)throw Error('Different event inventories')
		const options=v.retained.map(index=>{
			const q=v.choices[index]
			const match=state.indices.some(i=>['count','flag','d','hollow','reading'].every(k=>old.choices[i][k]===q[k]))
			return {index,...(q.heads?{heads:q.heads}:{}),...(q.innerMass!=null?{innerMass:q.innerMass}:{}),...(q.reading?{reading:q.reading}:{}),...(q.header?{header:true}:{}),count:q.count,flag:q.flag,d:q.d,hollow:q.hollow,
				unlinked:q.unlinked,...(q.detachedRun===undefined?{}:{detachedRun:q.detachedRun}),
				...(q.flagRun===undefined?{}:{flagRun:q.flagRun}),...(q.acrossPaper===undefined?{}:{acrossPaper:q.acrossPaper}),...(q.spliceFamily?{spliceFamily:q.spliceFamily}:{}),revise:q.revise||[],closedSupport:match,
				syncExcluded:v.excludedOnlyBySynchrony.includes(index)}
		})
		return [{stem:v.ref,heads:v.heads,options,closedSolvable:state.solvable,
			conditional:true,duration:null}]
	})
}
module.exports={evidence}
