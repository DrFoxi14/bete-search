'use strict'
// Match the four exterior positions to four independent terminal roots.
// Two tips on one fork cannot establish two different intersections.
function match(sides,chosen=[]){
	if(chosen.length===sides.length)return chosen
	for(const t of sides[chosen.length]){
		if(chosen.some(q=>q.root===t.root))continue
		const result=match(sides,[...chosen,t])
		if(result)return result
	}
}
function witness({relations:r,res:{graph:g}},symbol,im){
	const body=new Set(symbol.edges||[]),masses=new Set(symbol.masses||[])
	const sites=new Set([...masses].flatMap(i=>g.masses[i].nodes))
	for(const i of body){
		sites.add(g.edges[i].a)
		sites.add(g.edges[i].b)
	}
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(y=>y.lineIds)))
	const branches=[]
	for(const e of g.edges){
		if(!sites.has(e.a)&&!sites.has(e.b))continue
		if(!body.has(e.id)&&e.lineIds.some(i=>rows.has(i)))continue
		for(const tip of [e.a,e.b])if(g.nodes[tip].kind==='end'){
			const root=e.a+e.b-tip
			if(root!==tip&&sites.has(root))branches.push({root,tip,edge:e.id})
		}
	}
	if(new Set(branches.map(t=>t.root)).size<4)return
	const {d,n}=r.frame,w=im.width
	const ink=([x,y])=>im.v[Math.round(y)*w+Math.round(x)]
	if(![...body].every(i=>g.edges[i].points.every(ink)))return
	const coords=[d,n].map(([a,b])=>(x,y)=>a*x+b*y)
	for(const f of g.faces){
		if(!f.boundary.edges.some(i=>body.has(i))&&!f.boundary.masses.some(i=>masses.has(i)))continue
		const sides=coords.flatMap(fn=>{
			let lo=Infinity,hi=-Infinity
			for(const [y,x,z] of f.runs){
				lo=Math.min(lo,fn(x,y),fn(z,y))
				hi=Math.max(hi,fn(x,y),fn(z,y))
			}
			const project=t=>fn(g.nodes[t.tip].x,g.nodes[t.tip].y)
			return [branches.filter(t=>project(t)<lo),branches.filter(t=>project(t)>hi)]
		})
		const found=match(sides)
		if(!found)continue
		const edges=found.map(t=>t.edge)
		if(!edges.every(i=>g.edges[i].points.every(ink)))continue
		const paper=new Set()
		for(const [y,x,z] of f.runs)for(let k=y*w+x;k<=y*w+z;k++)paper.add(k)
		if(!paper.size||[...paper].some(k=>im.v[k]||[k-w,k+w,k-1,k+1].some(j=>!paper.has(j)&&!im.v[j])))continue
		return {face:f.id,roots:found.map(t=>t.root),tips:found.map(t=>t.tip),edges}
	}
}
module.exports={witness}
