'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {candidates,apply}=require('./pen-bar-chain')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const found=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=['row-bridge-rest','bar-chain'].map(k=>read('integral-pen-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im)
	if(proofs.length){
		const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		const [before,after]=['row-bridge-rest','bar-chain'].map(k=>evalPage(page,root+'integral-pen-'+k,{}, {useInkPaths:true}))
		for(const k of ['bars','heads','stems','beams','headStem','stemBeam','dots','flags'])assert.deepEqual(before[k],after[k])
		const staff=id=>after.clefTruth.find(q=>q.staff===id&&q.strict)?.gt
		for(const p of proofs){
			const bars=gt.nodes.filter(n=>/^barline/.test(n.cls)&&p.edges.every(k=>
				a.res.graph.edges[k].points.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))))
			assert.equal(bars.length,1)
			const [bar]=bars
			const separators=bar.in.map(i=>gt.byId.get(i)).filter(n=>n.cls==='measureSeparator'&&
				[p.anchor,p.staff].every(id=>n.out.includes(staff(id))))
			assert.equal(separators.length,1)
			for(const k of p.edges){
				const v=im.v.slice()
				for(const [x,y] of a.res.graph.edges[k].points)v[Math.round(y)*im.width+Math.round(x)]=0
				assert(!candidates(a,{...im,v}).some(t=>t.bar===p.bar&&t.staff===p.staff))
			}
			apply(a,p)
			found.push({page,bar:bar.id,staff:staff(p.staff),contacts:p.contacts.length})
		}
		if(a.brain){
			assert(!a.priorBrain)
			a.priorBrain=a.brain
			delete a.brain
		}
	}
	assert.deepEqual(a,b)
	const [old,m]=['row-bridge-rest','bar-chain'].map(k=>read('score-pen-'+k+'/'+page+'.fill'))
	const domains=t=>t.vars.map(({excludedOnlyBySynchrony,...x})=>x)
	assert.deepEqual(domains(old),domains(m))
	assert.deepEqual(old.independent,m.independent)
}
console.log(found)
