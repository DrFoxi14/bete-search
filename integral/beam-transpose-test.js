'use strict'
// Change the coordinate basis of the inputs read by the relation layer.
// This does not re-extract the primitive graph from the bitmap.
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const fill=process.argv.includes('--fill-chords')
const ports=process.argv.includes('--beam-ports')
const stage=ports?{prior:'flag-conflicts'}:fill?{prior:'repeat-pairs'}:require('./beam-stages').select('beam-closed-end')
const {prior}=stage
const swap=([x,y])=>[y,x]
const point=t=>Object.assign(t,{x:t.y,y:t.x})
let tested=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {res:{graph:g,lines},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const detect=ports?(ctx,image)=>{
		const {beamDomains}=require('../data/int-results/integral-rhythm-flag-conflicts/'+page+'.json')
		const ids=beamDomains.flatMap(d=>d.beams.filter(b=>d.solutions.some(q=>!q.required.includes(b.id))).map(b=>b.id))
		return require('./beam-port-paths').paths(ctx,image,ids)
	}:fill?(ctx,image)=>{
		const base=require('../data/int-results/integral-rhythm-repeat-pairs/'+page+'.json')
		const result=require('./fill-chords').extend(ctx,image,base)
		return [...result.chords,...result.groups.slice(base.groups.length)]
	}:stage.detect
	const expected=detect(index(input),im)
	const {width,height}=im,v=new Uint8Array(width*height)
	for(let y=0;y<height;y++)for(let x=0;x<width;x++)v[x*height+y]=im.v[y*width+x]
	for(const n of g.nodes){
		point(n)
		n.pixels=n.pixels.map(swap)
	}
	for(const t of [...lines,...g.edges])t.points=t.points.map(swap)
	for(const t of r.signals)if(t.proof?.proof?.upper!=null&&t.before?.stems){
		for(const [,s] of t.before.stems.entries)if(s.headPoint)s.headPoint=swap(s.headPoint)
	}
	for(const m of [...g.masses,...g.faces]){
		point(m)
		for(const p of [...m.lobes||[],...m.saddles||[]])point(p)
		m.runs=m.runs.flatMap(([y,l,h])=>Array.from({length:h-l+1},(_,i)=>[l+i,y,y]))
	}
	for(const h of r.heads)point(h)
	for(const s of [...r.stems,...r.barlines,...r.beams]){
		for(const k of [1,2]){
			const x='x'+k,y='y'+k
			if(x in s&&y in s)Object.assign(s,{[x]:s[y],[y]:s[x]})
		}
		if(s.headPoint)s.headPoint=swap(s.headPoint)
		if(s.freePoint)s.freePoint=swap(s.freePoint)
	}
	for(const key of ['d','n'])r.frame[key]=swap(r.frame[key])
	const actual=detect(index(input),{width:height,height:width,v})
	for(const c of actual)if(c.x!=null)point(c)
	assert.deepEqual(actual,expected,page)
	tested+=expected.length
}
assert(tested)
console.log({transposed:pages.length,tested})
