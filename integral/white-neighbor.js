'use strict'
const {sampled}=require('./anchor-cycle')
const {continuous}=require('./beam-sets')

// Match a cached face to the current paper by exact pixel membership.
function regionOf(face,im,atlas){
	const [y,x]=face.runs[0],id=atlas.labels[y*im.width+x]
	if(id<0||atlas.regions[id].border)return
	let area=0
	for(const [j,a,b] of face.runs){
		area+=b-a+1
		for(let i=a;i<=b;i++)if(atlas.labels[j*im.width+i]!==id)return
	}
	if(area===atlas.regions[id].area)return id
}

function neighbor(g,im,atlas,t,shafts){
	if(!g.faces?.length)return
	const face=g.faces.find(f=>{
		const [y,x]=f.runs[0]
		return atlas.labels[y*im.width+x]===t.region&&regionOf(f,im,atlas)===t.region
	})
	if(!face)return
	const walls=new Set(face.boundary.edges.filter(id=>{
		const e=g.edges[id]
		return !shafts.includes(e)&&t.cuts.some(c=>e.lineIds.includes(c.line))
	}))
	const candidates=[]
	for(const f of g.faces){
		if(f===face)continue
		const row=f.boundary.edges.find(id=>walls.has(id))
		if(row===undefined)continue
		const edges=shafts.filter(e=>f.boundary.edges.includes(e.id))
		if(edges.length)candidates.push({f,row,edges})
	}
	if(candidates.length!==1)return
	const [{f,row,edges}]=candidates
	const adjacent=regionOf(f,im,atlas)
	if(adjacent===undefined||adjacent===t.region||!continuous([sampled(g.edges[row])],g.nodes,im))return
	const ends=[]
	for(const e of edges){
		for(const id of [e.a,e.b]){
			const node=g.nodes[id]
			if(node.kind!=='end'||node.degree!==1)continue
			if(!continuous([sampled(e)],g.nodes,im))continue
			ends.push({shaft:e.id,tip:id,point:node.pixels[0]})
		}
	}
	if(ends.length===1)return {...ends[0],row,adjacent}
}
module.exports={neighbor,regionOf}
