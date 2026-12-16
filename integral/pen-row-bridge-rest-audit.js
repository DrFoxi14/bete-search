'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {candidates,apply}=require('./pen-row-bridge-rest')
const {requests}=require('./score-row-rest-domain')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const found=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=['row-stack','row-bridge-rest'].map(k=>read('integral-pen-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const prior=k=>read('score-pen-row-stack/'+page+'.'+k)
	const report=requests(prior('fill'),prior('voices'),candidates(a,im))
	assert.deepEqual(report,read('integral-pen-row-bridge-rest/'+page+'.requests'))
	const proofs=report.filter(t=>t.proposed)
	if(proofs.length){
		const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		const model=read('score-pen-row-bridge-rest/'+page+'.fill')
		for(const p of proofs){
			const m=p.mark
			const refs=gt.nodes.filter(n=>n.cls.startsWith('rest')&&m.edges.every(k=>
				a.res.graph.edges[k].points.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))))
			assert.equal(refs.length,1)
			for(const k of [...m.edges,...m.ports]){
				const v=im.v.slice()
				for(const [x,y] of a.res.graph.edges[k].points)v[Math.round(y)*im.width+Math.round(x)]=0
				assert(!candidates(a,{...im,v}).some(t=>t.stroke===m.stroke))
			}
			apply(a,p)
			const symbol=a.relations.symbols.at(-1),event=model.vars.find(t=>t.kind==='rest'&&t.ref===symbol.id)
			assert.equal(event.duration,null)
			const units=event.retained.map(i=>event.choices[i].restUnits||0)
			assert.deepEqual(units.sort(),[0,2,4])
			found.push({page,id:refs[0].id,reference:refs[0].cls,units,deltas:p.peers.map(q=>Number(q.ticks)-Number(q.from))})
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
