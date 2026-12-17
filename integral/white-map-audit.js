'use strict'
const {mapPaper}=require('./white-map')
const {decodeGray}=require('../tools/muscima/png')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const fs=require('node:fs')
const assert=require('node:assert/strict')
const total={pages:0,paper:0,border:0,closed:0,faces:0,extra:0,extraPixels:0}
for(const page of pages){
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),before=im.v.slice()
	const {labels,regions}=mapPaper(im)
	assert.deepEqual(im.v,before)
	const {res:{graph:g}}=JSON.parse(fs.readFileSync('data/int-results/integral-chord-contacts/'+page+'.json'))
	const found=new Set()
	for(const f of g.faces){
		let area=0,id
		for(const [y,x,z] of f.runs){
			id??=labels[y*im.width+x]
			for(let j=x;j<=z;j++)assert.equal(labels[y*im.width+j],id)
			area+=z-x+1
		}
		assert(id>=0&&!found.has(id)&&!regions[id].border)
		assert.equal(regions[id].area,area)
		found.add(id)
	}
	let paper=0
	for(let k=0;k<labels.length;k++){
		if(im.v[k])assert.equal(labels[k],-1)
		else{assert(labels[k]>=0);paper++}
	}
	assert.equal(paper,regions.reduce((n,r)=>n+r.area,0))
	const closed=regions.filter(r=>!r.border),extra=closed.filter(r=>!found.has(r.id))
	total.pages++
	total.paper+=paper
	total.border+=regions.length-closed.length
	total.closed+=closed.length
	total.faces+=found.size
	total.extra+=extra.length
	total.extraPixels+=extra.reduce((n,r)=>n+r.area,0)
	console.log(page,closed.length,found.size,extra.length)
}
console.log(total)
