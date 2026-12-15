'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {repairs}=require('./shared-carrier')
let chords=0,beamed=0
for(const page of pages){
	const input=JSON.parse(fs.readFileSync('data/int-results/integral-partition/'+page+'.json','utf8'))
	const ctx=index(input),{r,edges,g,raw}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const cases=repairs(ctx,im)
	for(const c of cases){
		if(c.chord)chords++
		else beamed++
		function reject(){
			assert(!repairs(ctx,im).some(p=>p.beam===c.beam),page+' accepted damaged evidence')
		}
		const es=edges.get(c.line)
		for(const e of es)[e.a,e.b]=[e.b,e.a]
		assert.deepEqual(repairs(ctx,im),cases)
		for(const e of es)[e.a,e.b]=[e.b,e.a]
		const s=r.stems.find(s=>s.id===c.drop.stem)
		const point=s.freePoint
		s.freePoint=s.headPoint
		reject()
		s.freePoint=point
		r.stems.push({...s,id:Math.max(...r.stems.map(s=>s.id))+1})
		reject()
		r.stems.pop()
		const [x,y]=raw.get(c.line).points[0].map(Math.round)
		const pixel=im.width*y+x
		assert(im.v[pixel])
		const value=im.v[pixel]
		im.v[pixel]=0
		reject()
		im.v[pixel]=value
		edges.set(c.line,es.filter(e=>e.id!==c.spur))
		reject()
		edges.set(c.line,es.filter(e=>!c.keep.sites.includes(e.a)&&!c.keep.sites.includes(e.b)))
		reject()
		edges.set(c.line,es)
		if(c.chord){
			const tip=g.nodes[c.tip]
			tip.masses.push(c.keep.mass)
			reject()
			tip.masses.pop()
		}else{
			const line=1+Math.max(...edges.keys())
			edges.set(line,edges.get(c.lineBeam))
			const owner=r.beams.find(b=>b.id===c.existing)
			if(owner)r.beams.push({...owner,id:1+Math.max(...r.beams.map(b=>b.id)),lineId:line,lineIds:[line]})
			reject()
			if(owner)r.beams.pop()
			edges.delete(line)
		}
		assert.deepEqual(repairs(ctx,im),cases)
	}
}
assert(chords&&beamed)
console.log('carrier-test OK',{chords,beamed})
