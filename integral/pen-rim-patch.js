'use strict'
const {cycle}=require('./accidental-cycle')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const ends=e=>[e.a,e.b]
function patch(g,es,im){
	const vertices=[...new Set(es.flatMap(ends))]
	if(vertices.some(i=>g.nodes[i].masses.length>1))return
	const key=i=>g.nodes[i].masses.length?-1-g.nodes[i].masses[0]:i
	const groups=[...new Set(vertices.map(key))].filter(i=>i<0)
	if(!groups.length)return
	const joined=[]
	for(const k of groups){
		const ports=vertices.filter(i=>key(i)===k)
		const body=pixels(g.masses[-1-k])
		if(!body.length)return
		const cells=[...ports.map(i=>({a:i,b:i,points:[]})),
			...es.filter(e=>key(e.a)===k&&key(e.b)===k)]
		// Each run has its own raster support. Sampling between runs
		// would create fictitious connecting strokes.
		for(const p of body)cells.push({a:ports[0],b:ports[0],points:[p]})
		if(!supported(cells,g.nodes,im))return
		joined.push(...cells)
	}
	if(!supported([...es,...joined],g.nodes,im))return
	const graph=es.map(e=>({a:key(e.a),b:key(e.b),e})).filter(t=>t.a!==t.b)
	const c=cycle(graph)
	if(!c||new Set(c.rim.flatMap(ends)).size!==c.rim.length)return
	return {rim:c.rim.map(t=>t.e),masses:groups.map(i=>-1-i)}
}
module.exports={patch}
const owner=require('./pen-rim-owner')
function candidates(input,im){
	return owner.candidates(input,im,patch)
}
module.exports.candidates=candidates
module.exports.apply=owner.apply
