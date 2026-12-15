'use strict'
const assert=require('assert/strict')
const {splitRoute,repairs}=require('./term-graph')
const nodes=[1,3,4,3,3].map(degree=>({degree}))
const edges=[[0,1],[1,2],[2,3,7],[2,4,8]].map(([a,b,...lineIds])=>({a,b,lineIds}))
const route=es=>splitRoute(es,[7,8],nodes)
assert.deepEqual(route(edges),{tip:0,fork:1,joint:2})
assert.deepEqual(route(edges),route(edges.map(({a,b,lineIds})=>({a:b,b:a,lineIds})).reverse()))
assert(!route(edges.slice(1)))
assert(!route([...edges,edges[1]]))
assert(!route([...edges.slice(0,2),{a:2,b:3,lineIds:[7,8]}]))
assert(!route([...edges,edges[2]]))

// Remove the physical contacts used by each proposal, without annotations.
const {decodeGray}=require('../tools/muscima/png')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const kinds=new Set()
for(const page of pages){
	const input=require('../data/int-results/integral-anchors/'+page+'.json')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const {relations:r,res}=input
	for(const p of repairs(input,im)){
		kinds.add(p.kind)
		const s=r.stems.find(t=>t.id===p.id)
		const b=r.beams.find(t=>t.id===p.beam)
		const line=p.hook??p.extend??b.lineIds[0]
		const edges=res.graph.edges.filter(e=>!e.lineIds.includes(line))
		const broken={relations:r,res:{...res,graph:{...res.graph,edges}}}
		assert(!repairs(broken,im).some(t=>t.id===p.id))
		const [x,y]=p.xy,k=y*im.width+x,ink=im.v[k]
		im.v[k]=0
		assert(!repairs(input,im).some(t=>t.id===s.id))
		im.v[k]=ink
	}
}
assert.deepEqual(kinds,new Set(['fork','split','join']))
console.log('term OK')
