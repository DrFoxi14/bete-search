'use strict'
// Strict inequalities over finite ordered domains. After convergence the
// vector of minima is a simultaneous solution, as is the vector of maxima.
// Pinning one value before propagation gives exact two-site projections.
function reduce(domains,edges){
	const values=new Map(domains)
	let changed=true
	while(changed){
		changed=false
		for(const [a,b] of edges){
			const x=values.get(a),y=values.get(b)
			if(!x.length||!y.length||a===b)return
			const left=x.filter(i=>i<Math.max(...y)),right=y.filter(j=>j>Math.min(...x))
			if(!left.length||!right.length)return
			if(left.length!==x.length||right.length!==y.length)changed=true
			values.set(a,left)
			values.set(b,right)
		}
	}
	return values
}
function network(domains,groups){
	const graph=new Map(),components=[],byId=new Map()
	for(const {heads} of groups)for(let i=1;i<heads.length;i++){
		const a=heads[i-1],b=heads[i]
		for(const id of [a,b]){
			if(!graph.has(id))graph.set(id,[])
			graph.get(id).push([a,b])
		}
	}
	for(const id of graph.keys()){
		if(byId.has(id))continue
		const seen=new Set([id]),links=new Set()
		for(const k of seen)for(const e of graph.get(k)){
			seen.add(e[0]);seen.add(e[1])
			if(k===e[0])links.add(e)
		}
		const heads=[...seen],edges=[...links],initial=new Map(heads.map(k=>[k,domains.get(k)||[]]))
		const values=reduce(initial,edges)
		const c={heads,edges,conflict:!values,values:values&&heads.map(k=>values.get(k))}
		components.push(c)
		for(const k of heads)byId.set(k,{c,values})
	}
	const get=id=>byId.has(id)?byId.get(id).values?.get(id):domains.get(id)
	function differences(a,b){
		const x=get(a),y=get(b),out=new Set()
		if(!x||!y)return []
		const p=byId.get(a)
		for(const i of x){
			let ys=y
			if(a===b)ys=[i]
			else if(p&&p.c===byId.get(b)?.c){
				const pinned=new Map(p.values)
				pinned.set(a,[i])
				ys=reduce(pinned,p.c.edges)?.get(b)||[]
			}
			for(const j of ys)out.add(j-i)
		}
		return [...out].sort((a,b)=>a-b)
	}
	return {get,differences,components}
}
function review(r,position,layers,m,model){
	const sites=new Map(position.heads.map(p=>[p.head,p]))
	for(const layer of layers)for(const p of layer.proposals)sites.set(p.head,{staff:p.staff,indices:[p.index]})
	const net=network(new Map([...sites].map(([id,t])=>[id,t.indices])),layers.at(-1).chordOrder.groups)
	const {get,differences,components}=net
	const chords=[],steps=[],seen=new Set(),heads=new Map(r.heads.map(h=>[h.id,h])),stems=new Map(r.stems.map(s=>[s.id,s]))
	for(const side of model.sides){
		const path=side.events.map(id=>({id,v:m.vars[id]})).sort((a,b)=>a.v.lo-b.v.lo)
		for(let i=1;i<path.length;i++){
			const a=path[i-1],b=path[i]
			if(!(a.v.hi<b.v.lo))continue
			const pair=[a,b].map(({v})=>{
				if(v.kind!=='stem'||!v.heads?.length)return
				const s=stems.get(v.ref)
				if(!s||s.heads.length!==v.heads.length||!s.heads.every(id=>v.heads.includes(id)))return
				if(!s.heads.every(id=>heads.get(id)?.staff===side.staff&&heads.get(id).stems.includes(s.id)))return
				return s
			})
			const [left,right]=pair
			if(!left||!right||left.heads.some(id=>right.heads.includes(id)))continue
			const key=JSON.stringify([side.staff,side.bars,a.id,b.id])
			if(seen.has(key))continue
			seen.add(key)
			const context={staff:side.staff,bars:side.bars,events:[a.id,b.id]}
			const eligible=id=>sites.get(id)?.staff===side.staff&&get(id)?.length
			const chord=left.heads.length>1||right.heads.length>1
			const comparisons=[]
			for(const x of left.heads.filter(eligible))for(const y of right.heads.filter(eligible)){
				const t={heads:[x,y],deltas:differences(x,y)}
				if(chord)comparisons.push(t)
				else steps.push({...context,...t})
			}
			if(!chord||!comparisons.length)continue
			const partial=comparisons.length!==left.heads.length*right.heads.length
			const translation=partial?undefined:require('./chord-displacement').compare(left,right,layers.at(-1).chordOrder.groups,net)
			chords.push({...context,stems:[left.id,right.id],comparisons,partial,...(translation?{translation}:{})})
		}
	}
	return {conditional:true,reconstructed:false,components,steps,chords,
		assumptions:['valid-staff-sites','ordered-distinct-chord-sites','observed-event-order-only']}
}
module.exports={reduce,network,review}
