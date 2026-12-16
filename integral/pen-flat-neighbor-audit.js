'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {candidates,apply}=require('./pen-flat-neighbor')
const {context}=require('./pen-note-context')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(p+'.json'))
const found=[]
assert.equal(pages.length,15)
for(const page of pages){
	const stages=['flag-return-mass','flat-neighbor'].map(k=>root+'integral-pen-'+k)
	const [a,b]=stages.map(k=>read(k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im),traces=[{ledgerIds:[],flagLinks:[]},{ledgerIds:[],flagLinks:[]}]
	const [before,after]=stages.map((k,i)=>evalPage(page,k,traces[i],{useInkPaths:true}))
	assert.deepEqual(traces[0],traces[1])
	for(const k of ['heads','stems','headStem','beams','stemBeam','bars','dots','flags','ledgers'])assert.deepEqual(before[k],after[k])
	if(proofs.length){
		const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		const H=new Map(traces[1].heads),S=new Map(traces[1].stems)
		const ctx=context(b)
		for(const p of proofs){
			for(const k of p.edges){
				const v=im.v.slice()
				for(const [x,y] of a.res.graph.edges[k].points)v[Math.round(y)*im.width+Math.round(x)]=0
				assert(!candidates(a,{...im,v}).some(t=>t.head===p.head))
			}
			apply(a,p)
			const symbol=a.relations.symbols.at(-1),sign=ctx.signs.find(t=>t.id===symbol.id)
			assert.deepEqual(sign.targets,[p.head])
			assert(sign.unassigned&&symbol.hypothesis)
			const h=gt.byId.get(H.get(p.head))
			const hits=gt.nodes.filter(n=>n.cls.startsWith('accidental')&&p.ink.every(k=>
				a.res.graph.edges[k].points.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))))
			assert.equal(hits.length,1)
			assert.equal(hits[0].cls,'accidentalFlat')
			assert(h.out.includes(hits[0].id)&&h.out.includes(S.get(p.stem)))
			found.push({page,head:h.id,flat:hits[0].id,headerOpen:sign.headerOpen})
		}
		if(a.brain){
			assert(!a.priorBrain)
			a.priorBrain=a.brain
			delete a.brain
		}
	}
	assert.deepEqual(a,b)
}
console.log({pages:pages.length,found})
