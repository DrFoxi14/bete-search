'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {terminals}=require('./pen-terminal-pair')
const {candidates}=require('./pen-shared-rest')
const {pixels}=require('./gap-mass')
const stage='pen-row-contact',root='data/int-results/'
const read=k=>JSON.parse(fs.readFileSync(root+k+'.json'))
let cuts=0
for(const p of pages){
	const t=read('score-'+stage+'/'+p+'.review').ownerJoin
	const proofs=t.clocks.groups.flatMap(g=>g.revisions.map(q=>q.proof))
	if(!proofs.length&&!t.rests.length)continue
	const a=read('integral-'+stage+'/'+p),im=decodeGray('data/muscima-pp/images/'+p+'.png')
	const g=a.res.graph
	for(const rest of t.rests){
		for(const i of rest.masses){
			const [x,y]=pixels(g.masses[i])[0],k=x+y*im.width
			const prior=im.v[k]
			assert(prior)
			im.v[k]=0
			assert(!candidates(a,im).some(q=>q.masses.includes(i)))
			im.v[k]=prior
			cuts++
		}
	}
	for(const proof of proofs){
		const refs=new Set([proof.stem])
		assert(terminals(a,im,refs).some(t=>t.root===proof.root))
		for(const i of proof.edges){
			const e=g.edges.find(t=>t.id===i)
			const prior=e.lineIds
			e.lineIds=[]
			assert(!terminals(a,im,refs).some(t=>t.root===proof.root))
			e.lineIds=prior
			cuts++
		}
	}
}
console.log({cuts})
