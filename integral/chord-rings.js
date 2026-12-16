'use strict'
const {supported}=require('./anchor-cycle')
// Contract only the shared ink region. A ring is a connected, 2-regular
// boundary through that region, including a possible one-edge loop.
function ring(g,m,f,im){
	if(f.boundary.masses.length!==1||f.boundary.masses[0]!==m)return false
	const degree=new Map(),edges=f.boundary.edges.map(i=>g.edges[i]?.id===i?g.edges[i]:g.edges.find(e=>e.id===i)),links=[]
	if(!edges.length||edges.includes(undefined))return false
	for(const e of edges){
		const ends=[]
		for(const i of [e.a,e.b]){
			const ms=g.nodes[i].masses
			if(ms.some(j=>j!==m))return false
			const key=ms.length?'mass':i
			ends.push(key)
			degree.set(key,(degree.get(key)||0)+1)
		}
		links.push(ends)
	}
	if(!degree.has('mass')||[...degree.values()].some(d=>d!==2))return false
	const seen=new Set(['mass'])
	for(const i of seen)for(const pair of links)if(pair.includes(i))for(const j of pair)seen.add(j)
	if(seen.size!==degree.size||!edges.every(e=>supported([e],g.nodes,im)))return false
	for(const [y,a,b] of f.runs)for(let x=a;x<=b;x++)if(im.v[y*im.width+x])return false
	return true
}
function pair(r,g,m,h,im){
	if(!r.signals.some(t=>t.kind==='cap-fără-talie'&&t.heads?.includes(h)))return
	const fs=g.faces.filter(f=>ring(g,m,f,im))
	if(fs.length!==2||fs[0].boundary.edges.some(i=>fs[1].boundary.edges.includes(i)))return
	const prior=fs.filter(f=>r.signals.some(t=>t.kind==='umplere-ambiguă'&&t.heads?.includes(h)&&t.faces?.includes(f.id)))
	if(prior.length!==1)return
	return {head:h,mass:m,original:prior[0].id,added:fs.find(f=>f!==prior[0]).id}
}
module.exports={ring,pair}
