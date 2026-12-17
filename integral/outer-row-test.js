'use strict'
const {review}=require('./outer-row')
const assert=require('node:assert/strict')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const sense of [1,-1]){
	const n=[-d[1]*sense,d[0]*sense]
	const xy=u=>[8+d[0]*u,8+d[1]*u]
	const key=([x,y])=>x+y*17
	const im={width:17,height:17,v:new Uint8Array(17*17)}
	const points=[-2,-1,0,1,2].map(xy)
	for(const p of points)im.v[key(p)]=255
	const h={id:1,staff:0,x:8,y:8,stems:[2],hollow:false}
	const s={id:2,heads:[1],lineIds:[3]}
	const rows=[{lineIds:[4]},{lineIds:[]},{lineIds:[]}]
	const r={frame:{d,n},staves:[{id:0,rows}],heads:[h],stems:[s],unexplained:[]}
	const input={relations:r,res:{lines:[{id:4,points}]}}
	const run=(heads=[])=>review(input,im,{heads},[]).proposals
	assert.equal(run()[0].index,0)
	rows.reverse()
	assert.equal(run()[0].index,4)
	assert(!run([{head:1,indices:[3,4]}]).length)
	for(const u of [-1,0,1]){
		im.v[key(xy(u))]=0
		assert(!run().length)
		im.v[key(xy(u))]=255
	}
	s.heads=[]
	assert(!run().length)
	s.heads=[1]
	r.unexplained.push({ledgerHeads:[1]})
	assert(!run().length)
}
console.log('outer-row OK')
