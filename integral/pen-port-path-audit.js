'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {paths}=require('./pen-shaft-path')
const root='data/int-results/',dirs=['quarter-fork','port-path'].map(t=>root+'integral-pen-'+t)
const totals=[{},{}]
assert.equal(pages.length,15)
for(const page of pages){
	const [input,after]=dirs.map(d=>JSON.parse(fs.readFileSync(d+'/'+page+'.json')))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const routes=paths(input,im,true)
	for(const p of routes){
		const s=input.relations.stems.find(s=>s.id===p.stem)
		assert(!s.inkPath)
		assert.deepEqual(p.pixels[0],s.freePoint.map(Math.round))
		const end=input.res.graph.nodes[p.to]
		assert.deepEqual(p.pixels.at(-1),[end.x,end.y].map(Math.round))
		assert.equal(new Set(p.pixels.map(q=>q.join())).size,p.pixels.length)
		const v=im.v.slice()
		for(const [i,[x,y]] of p.pixels.entries()){
			assert(v[y*im.width+x])
			if(i)assert.equal(Math.max(Math.abs(x-p.pixels[i-1][0]),Math.abs(y-p.pixels[i-1][1])),1)
			v[y*im.width+x]=0
		}
		assert(!paths(input,{...im,v},true).some(t=>t.stem===s.id))
		s.inkPath=p
	}
	assert.deepEqual(input,after)
	const traces=[{},{}]
	const [a,b]=dirs.map((dir,i)=>{
		const e=evalPage(page,dir,traces[i],{useInkPaths:true})
		for(const [k,n] of Object.entries({found:e.stems.found,fp:e.stems.fp.length,hs:e.headStem.recalled,
			wrongHS:e.headStem.wrong,sb:e.stemBeam.recalled,wrongSB:e.stemBeam.wrong}))totals[i][k]=(totals[i][k]||0)+n
		return e
	})
	for(const k of ['headStem','stemBeam']){
		for(const id of a[k].foundIds)assert(b[k].foundIds.includes(id))
		assert(b[k].wrong<=a[k].wrong)
	}
	for(const k of ['heads','stems','beams'])for(const [id,ref] of traces[0][k])assert.deepEqual(new Map(traces[1][k]).get(id),ref)
	assert(b.stems.fp.length<=a.stems.fp.length)
}
console.log(totals)
