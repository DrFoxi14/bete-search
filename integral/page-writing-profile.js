'use strict'
// Index connected neighborhoods of free terminals. Every contact with
// the rest of the graph must be accounted for by a staff row.
function neighborhoods({relations:r,res:{graph:g}}){
	const [dx,dy]=r.frame.d,[nx,ny]=r.frame.n
	const u=t=>dx*t.x+dy*t.y,v=t=>nx*t.x+ny*t.y
	const at=g.nodes.map(()=>[])
	for(const e of g.edges)for(const i of [e.a,e.b])at[i].push(e)
	const roots=new Map()
	for(const t of g.nodes.filter(t=>t.kind==='end')){
		const [e]=at[t.id]
		if(!e||at[t.id].length!==1)continue
		const j=e.a+e.b-t.id
		if(!roots.has(j))roots.set(j,[])
		roots.get(j).push(t)
	}
	const out=[]
	for(const st of r.staves){
		const rows=st.rows
		const space=t=>rows.filter(q=>q.a+q.b*u(t)<v(t)).length
		const stream=[...roots.keys()].filter(i=>space(g.nodes[i])>0&&space(g.nodes[i])<rows.length)
			.sort((i,j)=>u(g.nodes[i])-u(g.nodes[j]))
		for(let i=0;i<stream.length;i++){
			const group=new Set(),body=new Set(),ports=new Set(),tips=[]
			for(let j=i;j<stream.length;j++){
				const k=stream[j]
				if(g.nodes[k].masses.length)break
				if(j>i&&!at[k].some(e=>group.has(e.a+e.b-k)))break
				group.add(k)
				tips.push(...roots.get(k))
				for(const e of at[k]){
					const other=e.a+e.b-k
					if(group.has(other)||g.nodes[other].kind==='end'){
						ports.delete(e)
						body.add(e)
					}else ports.add(e)
				}
				const contacts=[...ports].map(e=>rows.findIndex(q=>q.lineIds.some(id=>e.lineIds.includes(id))))
				if(!contacts.length||contacts.includes(-1))continue
				const ordered=tips.slice().sort((a,b)=>u(a)-u(b))
				if(ordered.some((t,k)=>k&&u(t)===u(ordered[k-1])))continue
				const spaces=ordered.map(space).filter((s,i,a)=>!i||s!==a[i-1])
				const rank=body.size-group.size-tips.length+1
				const code=JSON.stringify([contacts.sort((a,b)=>a-b),rank,spaces])
				out.push({staff:st.id,code,tips:ordered.map(t=>t.id),edges:[...body].map(e=>e.id),ports:[...ports].map(e=>e.id)})
			}
		}
	}
	return out
}
function profile(input,im,omit=new Set()){
	const g=input.res.graph
	const pool=neighborhoods(input).filter(q=>require('./anchor-cycle').supported(q.edges.map(i=>g.edges[i]),g.nodes,im))
	const dictionary=new Map(),queries=[]
	const symbols=input.relations.symbols.filter(s=>!omit.has(s.id))
	for(const q of pool){
		const matches=symbols.filter(s=>s.staff===q.staff&&s.edges?.length===q.edges.length&&q.edges.every(i=>s.edges.includes(i))&&!s.masses?.length)
		if(matches.length!==1)continue
		if(!dictionary.has(q.code))dictionary.set(q.code,[])
		const [s]=matches
		dictionary.get(q.code).push({symbol:s.id,kind:s.kind,edges:q.edges})
	}
	const used=new Set(symbols.flatMap(s=>s.edges||[]))
	for(const q of pool){
		const refs=dictionary.get(q.code)
		if(!refs||q.edges.some(i=>used.has(i))||refs.some(t=>t.kind!==refs[0].kind))continue
		queries.push({...q,kind:refs[0].kind,sources:refs.map(t=>t.symbol)})
	}
	// Replication requires disjoint observations. Never bootstrap from a query.
	const repeated=queries.filter(q=>{
		const refs=dictionary.get(q.code)
		return refs.some(a=>refs.some(b=>a.symbol!==b.symbol&&!a.edges.some(i=>b.edges.includes(i))))
	})
	const claims=repeated.filter(q=>!repeated.some(t=>q!==t&&t.edges.some(i=>q.edges.includes(i))))
	return {dictionary:[...dictionary],queries,claims,conditional:true,reconstructed:false}
}
module.exports={profile,neighborhoods}
