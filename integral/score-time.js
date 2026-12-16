'use strict'
// Difference constraints on a common integer clock. An unconstrained
// gap is strictly positive, not necessarily a whole tick. Scale by n+1
// so a path through n ordered boundaries can fit inside one tick.
function clock(order,intervals){
	const bars=[...new Set([...order,...intervals.map(t=>t.bars)].flat())]
	const scale=BigInt(bars.length+1),time=new Map(bars.map(i=>[i,0n]))
	const edges=order.map(([a,b])=>[a,b,1n])
	for(const {bars:[a,b],ticks} of intervals){
		const d=scale*BigInt(ticks)
		edges.push([a,b,d],[b,a,-d])
	}
	for(let i=0;i<bars.length;i++){
		let changed=false
		for(const [a,b,d] of edges)if(time.get(b)<time.get(a)+d){
			time.set(b,time.get(a)+d)
			changed=true
		}
		if(!changed)return {scale:String(scale),time:bars.map(j=>[j,String(time.get(j))])}
	}
	return null
}
// A private variable never appears in another side of this chain.
// At fixed elapsed time, keep the first witness for each assignment
// on the shared variables. The original options remain in the model.
function projections(sides,indices){
	const uses=new Map()
	for(const j of indices)for(const id of sides[j].ids)uses.set(id,(uses.get(id)||0)+1)
	const result=new Map()
	for(const j of indices){
		const side=sides[j],times=new Map()
		const shared=side.ids.flatMap((id,k)=>uses.get(id)>1?[k]:[])
		for(const [i,t] of side.options.entries()){
			if(!times.has(t.ticks))times.set(t.ticks,new Map())
			const group=times.get(t.ticks),key=shared.map(k=>t.picks[k]).join()
			if(!group.has(key))group.set(key,i)
		}
		result.set(j,times)
	}
	return result
}
function timeline(result,relations){
	const {systems,sides}=result
	const order=[]
	for(const staff of relations.staves){
		const bars=relations.barlines.filter(t=>t.staves.includes(staff.id)&&Number.isFinite(t.U)).sort((a,b)=>a.U-b.U)
		for(let i=1;i<bars.length;i++)if(bars[i-1].U<bars[i].U)order.push([bars[i-1].id,bars[i].id])
	}
	const unresolved=[],active=[]
	for(const [i,s] of systems.entries())(s.common.length?active:unresolved).push(i)
	const all=new Set(active),chains=[]
	for(const id of all){
		const group=new Set([id]),bars=new Set(systems[id].bars),variables=new Set()
		for(const i of group){
			all.delete(i)
			for(const j of systems[i].sides)for(const v of sides[j].ids)variables.add(v)
			for(const b of systems[i].bars)bars.add(b)
			for(const b of bars)for(const [x,y] of order){
				if(x===b)bars.add(y)
				if(y===b)bars.add(x)
			}
			for(const j of all)if(systems[j].bars.some(b=>bars.has(b))||systems[j].sides.some(k=>sides[k].ids.some(v=>variables.has(v))))group.add(j)
		}
		const ids=[...group],links=order.filter(([a])=>bars.has(a)),solutions=[]
		const projected=projections(sides,ids.flatMap(i=>systems[i].sides))
		function visit(k,used,intervals){
			if(k===ids.length){
				const proof=clock(links,intervals)
				if(proof)solutions.push({intervals,proof})
				return !!proof
			}
			const s=systems[ids[k]]
			let found=false
			for(const {ticks} of s.common){
				const trial={bars:s.bars,ticks}
				if(!clock(links,[...intervals,trial]))continue
				const witness=[]
				function assign(j,picks){
					if(j===s.sides.length)return visit(k+1,picks,[...intervals,{...trial,witness:[...witness]}])
					const side=sides[s.sides[j]]
					const options=projected.get(s.sides[j]).get(ticks)
					if(!options)return false
					for(const a of options.values()){
						const t=side.options[a]
						if(side.ids.some((i,h)=>picks.has(i)&&picks.get(i)!==t.picks[h]))continue
						const next=new Map(picks)
						side.ids.forEach((v,h)=>next.set(v,t.picks[h]))
						witness[j]=a
						if(assign(j+1,next))return true
					}
					return false
				}
				if(assign(0,used))found=true
			}
			return found
		}
		visit(0,new Map(),[])
		chains.push({ids,links,solutions})
	}
	return {unresolved,chains,scope:'locally-compatible-intervals',reconstructed:false}
}
module.exports={clock,timeline}
