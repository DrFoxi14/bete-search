'use strict'
const {component}=require('./space-ports')

// Two staff branches through the head and one terminal stem branch.
// No unassigned branches and no ambiguous shaft passing through the mass.
function terminal(input,h,m,b,im){
	const {res:{graph:g},relations:r}=input
	if(h.hollow!==false||h.stems.length!==1||b.through?.length!==1)return
	const stem=r.stems.find(s=>s.id===h.stems[0])
	if(!stem||!stem.heads.includes(h.id)||!stem.lineIds?.length)return
	const ids=new Set(m.nodes),branches=[]
	for(const e of g.edges){
		if(ids.has(e.a)===ids.has(e.b))continue
		const node=g.nodes[ids.has(e.a)?e.a:e.b]
		if(!node.pixels.length)return
		branches.push({edge:e.id,node:node.id,pixels:node.pixels,shaft:e.lineIds.some(i=>stem.lineIds.includes(i))})
	}
	if(branches.length!==3||new Set(branches.map(q=>q.node)).size!==3)return
	const pair=b.through[0]
	const row=branches.filter(q=>pair.includes(q.edge))
	const shaft=branches.find(q=>!pair.includes(q.edge))
	if(row.length!==2||row.some(q=>q.shaft)||!shaft?.shaft)return
	if(!component(h,m,branches.flatMap(q=>q.pixels),im))return
	return {stem:stem.id,shaft,row}
}
module.exports={terminal}
