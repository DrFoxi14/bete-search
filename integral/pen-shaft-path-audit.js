'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {paths}=require('./pen-shaft-path')
const root='data/int-results/',dir=root+'integral-pen-shaft-path',out=dir+'/'
const ladder=k=>JSON.parse(fs.readFileSync(root+'integral-pen-'+k+'/ladder.json')).rows
const before=ladder('tip-carrier'),after=ladder('shaft-path')
assert.equal(before.length,after.length)
for(const [i,{missing,...a}] of before.entries()){
	const {missing:next,...b}=after[i]
	assert.deepEqual(a,b)
	if(next.length)assert.deepEqual(next,missing)
}
const totals=[{},{}],report=[]
assert.equal(pages.length,15)
for(const page of pages){
	const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json'))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const routes=[]
	for(const s of input.relations.stems){
		if(!s.inkPath)continue
		const p=s.inkPath
		routes.push(p)
		delete s.inkPath
		assert.equal(p.stem,s.id)
		assert.deepEqual(p.pixels[0],[s.x1,s.y1].map(Math.round))
		assert.deepEqual(p.pixels.at(-1),[s.x2,s.y2].map(Math.round))
		assert.equal(new Set(p.pixels.map(q=>q.join())).size,p.pixels.length)
		assert(!im.v[p.gap[1]*im.width+p.gap[0]])
		for(const [i,[x,y]] of p.pixels.entries()){
			assert(im.v[y*im.width+x])
			if(i)assert.equal(Math.max(Math.abs(x-p.pixels[i-1][0]),Math.abs(y-p.pixels[i-1][1])),1)
		}
	}
	assert.deepEqual(input,JSON.parse(fs.readFileSync(root+'integral-pen-tip-carrier/'+page+'.json')))
	assert.deepEqual(routes,paths(input,im))
	const original={},curved={}
	const [a,b]=[original,curved].map((t,i)=>{
		const e=evalPage(page,dir,t,{useInkPaths:i===1})
		for(const [k,n] of Object.entries({found:e.stems.found,fp:e.stems.fp.length,hs:e.headStem.recalled,
			wrongHS:e.headStem.wrong,sb:e.stemBeam.recalled,wrongSB:e.stemBeam.wrong})){
			totals[i][k]=(totals[i][k]||0)+n
		}
		return e
	})
	const gain=curved.stemIds.filter(i=>!original.stemIds.includes(i))
	const loss=original.stemIds.filter(i=>!curved.stemIds.includes(i))
	assert.deepEqual(loss,[])
	for(const k of ['headStem','stemBeam']){
		for(const id of a[k].foundIds)assert(b[k].foundIds.includes(id))
		assert(b[k].wrong<=a[k].wrong)
	}
	for(const [id,ref] of original.stems)assert.equal(new Map(curved.stems).get(id),ref)
	assert(b.stems.fp.length<=a.stems.fp.length)
	report.push({page,routes:routes.length,gain,loss})
}
fs.writeFileSync(out+'report.json',JSON.stringify({totals,report},null,'\t'))
console.log(totals,report.reduce((s,t)=>s+t.routes,0),report.map(t=>[t.page.slice(14,16),t.gain.length,t.loss.length]))
