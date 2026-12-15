'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const shaft=process.argv.includes('--shaft')
const {branches}=require(shaft?'./shaft-branches':'./chord-branches')
let count=0
for(const page of pages){
	const input=JSON.parse(fs.readFileSync('data/int-results/integral-'+(shaft?'branches':'chord-path')+'/'+page+'.json','utf8'))
	const ctx=index(input),{r,g,edges,raw}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const cases=branches(ctx,im)
	for(const c of cases){
		count++
		const reject=()=>assert(!branches(ctx,im).some(t=>t.beam===c.beam),page+' accepted incomplete evidence')
		for(const e of g.edges)[e.a,e.b]=[e.b,e.a]
		assert.deepEqual(branches(ctx,im),cases)
		for(const e of g.edges)[e.a,e.b]=[e.b,e.a]
		const s=r.stems.find(s=>s.id===c.stem)
		const end=s.headPoint
		s.headPoint=null
		reject()
		s.headPoint=end
		const lines=c.additions.map(a=>a.line)
		if(!shaft)lines.push(c.proof.extension)
		for(const line of lines){
			const pts=raw.get(line).points
			const [x,y]=pts[Math.floor(pts.length/2)].map(Math.round)
			const k=y*im.width+x,value=im.v[k]
			assert(value)
			im.v[k]=0
			reject()
			im.v[k]=value
			ctx.used.add(line)
			reject()
			ctx.used.delete(line)
		}
		const routes=shaft?c.additions.map(a=>[r.stems.find(t=>t.id===a.stem).lineIds,a.route]):[[[c.proof.extension],c.proof.route]]
		for(const [ids,route] of routes){
			const saved=ids.map(i=>edges.get(i))
			for(const id of route){
				ids.forEach((i,j)=>edges.set(i,saved[j].filter(e=>e.id!==id)))
				reject()
				ids.forEach((i,j)=>edges.set(i,saved[j]))
			}
		}
		assert.deepEqual(branches(ctx,im),cases)
	}
}
assert(count)
console.log('branches-test OK',{count})
