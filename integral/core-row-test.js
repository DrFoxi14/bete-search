'use strict'
const assert=require('node:assert/strict')
const {review,crossing}=require('./core-row')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const parity of [1,-1]){
	const n=[-d[1]*parity,d[0]*parity],size=31
	const xy=(u,v)=>d.map((x,i)=>15+x*u+n[i]*v)
	const point=(u,v)=>{const [x,y]=xy(u,v);return {x,y}}
	const index=([x,y])=>x+y*size
	const im={width:size,height:size,v:new Uint8Array(size*size)}
	const row={a:15*(n[0]+n[1]),b:0,lineIds:[9]}
	const line={id:9,points:[]}
	const m={id:0,...point(0,0),runs:[],lobes:[point(-1,-1),point(1,1)]}
	for(let u=-12;u<=12;u++){
		const p=xy(u,0)
		line.points.push(p)
		im.v[index(p)]=255
	}
	const core=new Set()
	for(let u=-4;u<=4;u++)for(let v=-2;v<=2;v++){
		const p=xy(u,v)
		core.add(index(p))
		im.v[index(p)]=255
		m.runs.push([p[1],p[0],p[0]])
	}
	const head={id:4,hollow:false,staff:1,...point(0,0),stems:[]}
	const r={frame:{d,n},heads:[head],stems:[],staves:[{id:1,rows:[row]}]}
	const input={relations:r,res:{graph:{masses:[m]},lines:[line]}}
	const support=[{kind:'line',row:0,split:true,mass:0,ports:[{id:9,contact:true}]}]
	const run=(indices=[-1,0,1])=>review(input,im,{heads:[{head:4,staff:1,indices,support}]},{proposals:[]})
	assert.equal(run().proposals[0].index,0)
	assert.equal(run([1]).conflicts.length,1)
	assert(!run([1]).proposals.length)
	m.lobes[1]=point(1,-1)
	assert(!run().proposals.length)
	m.lobes[1]=point(1,1)
	for(const i of [-1,0,1]){
		const cut=index(xy(i,0))
		im.v[cut]=0
		assert(!crossing(line,xy(0,0),core,im,d))
		assert(!run().proposals.length)
		im.v[cut]=255
	}
	head.hollow=true
	assert(!run().proposals.length)
}
console.log('core-row OK')
