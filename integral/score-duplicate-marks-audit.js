'use strict'
// Check reference multiplicity only. No normalized masks enter the solver.
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse}=require('../tools/muscima/mung')
assert.equal(pages.length,15)
let dots=0,distinct=0
for(const page of pages){
	const {nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const groups=new Map()
	for(const n of nodes.filter(n=>n.cls==='augmentationDot')){
		dots++
		assert.equal(n.mask.length,n.w*n.h)
		assert(n.mask.some(Boolean))
		const key=JSON.stringify([n.left,n.top,n.w,n.h,Buffer.from(n.mask).toString('base64')])
		if(!groups.has(key))groups.set(key,[])
		groups.get(key).push(n)
	}
	distinct+=groups.size
	for(const group of groups.values())if(group.length>1){
		console.log(page,group.map(n=>[n.id,n.in]))
	}
}
console.log({dots,distinct})
