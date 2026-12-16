'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {candidates,apply}=require('./pen-rest-fork')
const read=p=>JSON.parse(fs.readFileSync('data/int-results/'+p+'.json'))
const found=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=['pen-row-turn','pen-rest-fork'].map(k=>read('integral-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im)
	if(proofs.length){
		const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		const m=read('score-pen-rest-fork/'+page+'.fill')
		const refs=new Set()
		for(const p of proofs){
			const hits=gt.nodes.filter(n=>n.cls.startsWith('rest')&&p.edges.every(k=>
				a.res.graph.edges[k].points.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))))
			assert.equal(hits.length,1)
			assert.equal(hits[0].cls,'rest8th')
			assert(!refs.has(hits[0].id))
			refs.add(hits[0].id)
			for(const k of p.edges){
				const v=im.v.slice()
				for(const [x,y] of a.res.graph.edges[k].points)v[Math.round(y)*im.width+Math.round(x)]=0
				assert(!candidates(a,{...im,v}).some(t=>t.edges.some(i=>p.edges.includes(i))))
			}
			apply(a,p)
			const sym=a.relations.symbols.at(-1)
			assert(sym.hypothesis&&sym.duration===null)
			const event=m.vars.find(q=>q.kind==='rest'&&q.ref===sym.id)
			assert.deepEqual(event.retained.map(i=>event.choices[i].reading),['rest','unassigned'])
			found.push({page,staff:p.staff,ref:hits[0].id})
		}
		if(a.brain){
			assert(!a.priorBrain)
			a.priorBrain=a.brain
			delete a.brain
		}
	}
	assert.deepEqual(a,b)
}
console.log(found)
