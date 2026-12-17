'use strict'
const assert=require('node:assert/strict')
const {review}=require('./white-band')
const {mapPaper}=require('./white-map')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const sense of [1,-1]){
	const n=[-d[1]*sense,d[0]*sense],width=31
	const im={width,height:width,v:new Uint8Array(width*width)}
	const xy=(u,v)=>[15+d[0]*u+n[0]*v,15+d[1]*u+n[1]*v]
	const key=([x,y])=>x+y*width
	const draw=(u,v)=>{im.v[key(xy(u,v))]=255}
	const rows=[],lines=[]
	for(const [id,v] of [-7,7].entries()){
		const points=[]
		for(let u=-12;u<=12;u++){draw(u,v);points.push(xy(u,v))}
		rows.push({a:15*(n[0]+n[1])+v,b:0,lineIds:[id]})
		lines.push({id,points})
	}
	for(const u of [-12,12])for(let v=-7;v<=7;v++)draw(u,v)
	const m={id:0,runs:[]}
	for(let u=-3;u<=3;u++)for(let v=-2;v<=2;v++){
		draw(u,v)
		const [x,y]=xy(u,v)
		m.runs.push([y,x,x])
	}
	const h={id:1,x:15,y:15,staff:0,hollow:false,stems:[]}
	const r={heads:[h],staves:[{id:0,rows}],frame:{d,n},beams:[],stems:[]}
	const input={relations:r,res:{lines,graph:{masses:[m]}}}
	const prior={heads:[{head:1,staff:0,indices:[0,1,2]}]},empty={proposals:[]}
	const run=()=>review(input,im,prior,empty,empty,empty)
	assert.equal(run().proposals[0].index,1)
	const original=im.v.slice()
	im.v[key(xy(12,0))]=0
	assert(!run().proposals.length)
	im.v.set(original)
	for(let u=-12;u<=12;u++)draw(u,0)
	assert(!run().proposals.length)
	im.v.set(original)
	input.res.graph.masses=[]
	assert.equal(run().unresolved.length,1)
	h.stems=[3]
	r.heads.push({id:2,staff:0,stems:[4]})
	r.stems=[{id:3,heads:[1],beams:[6]},{id:4,heads:[2],beams:[6]}]
	r.beams=[{id:6,stems:[3,4]}]
	assert(!run().proposals.length)
	prior.heads.push({head:2,staff:0,indices:[2]})
	assert.equal(run().proposals[0].links[0].anchor,2)
	r.stems[1].beams=[]
	assert(!run().proposals.length)
	assert.deepEqual(im.v,original)
	assert.equal(mapPaper(im).regions.filter(t=>!t.border).length,1)
}
console.log('white-band OK')
