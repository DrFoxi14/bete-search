'use strict'
const assert=require('node:assert/strict')
const {cut,review}=require('./space-cut')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const sense of [1,-1]){
	const n=[-d[1]*sense,d[0]*sense],size=31
	const point=(u,v)=>[15+u*d[0]+v*n[0],15+u*d[1]+v*n[1]]
	const key=([x,y])=>x+y*size
	const im={width:size,height:size,v:new Uint8Array(size*size)}
	const m={id:0,nodes:[0,1],through:[[0,1]],runs:[]}
	const g={masses:[m],edges:[],nodes:[]}
	const lines=[],rows=[]
	for(const [id,v] of [-7,6].entries()){
		const points=[]
		for(let u=-13;u<=13;u++){
			const p=point(u,v)
			points.push(p)
			im.v[key(p)]=255
		}
		lines.push({id,points})
		rows.push({a:15*(n[0]+n[1])+v,b:0,lineIds:[id]})
	}
	for(let u=-4;u<=4;u++)for(let v=Math.abs(u)===4?-7:-2;v<=2;v++){
		const [x,y]=point(u,v)
		im.v[key([x,y])]=255
		m.runs.push([y,x,x])
	}
	for(const [id,u] of [-4,4].entries()){
		g.nodes.push({id,pixels:[point(u,-7)]})
		g.edges.push({a:id,b:id+2,lineIds:[0]})
	}
	const h={id:7,staff:0,x:15,y:15,hollow:false,stems:[]}
	const r={heads:[h],stems:[],staves:[{id:0,rows}],frame:{d,n}}
	const input={relations:r,res:{graph:g,lines}}
	const prior={heads:[{head:7,staff:0,indices:[0,1,2]}]}
	const run=(proposals=[])=>review(input,im,prior,{proposals:[]},{proposals})
	assert.equal(run().proposals[0].index,1)
	const conflict=run([{head:7,staff:0,index:0}])
	assert(!conflict.proposals.length&&conflict.conflicts.length===1)
	for(const [u,v] of [[0,0],[0,6],[0,-7],[-4,-7],[4,-7]]){
		const k=key(point(u,v))
		im.v[k]=0
		assert(!run().proposals.length)
		im.v[k]=255
	}
	im.v[key(point(0,-4))]=255
	assert(!run().proposals.length)
	im.v[key(point(0,-4))]=0
	g.edges[0].a=1
	assert(!run().proposals.length)
	g.edges[0].a=0
	r.heads.push({...h,id:8})
	assert(!run().proposals.length)
	r.heads.pop()
	delete h.hollow
	assert(!run().proposals.length)
}
const im={width:9,height:9,v:new Uint8Array(81)}
im.v[10]=im.v[60]=255
const hit=cut({x:1,y:1},[Math.SQRT1_2,Math.SQRT1_2],1,im,new Map([[60,2]]))
assert.deepEqual(hit.paper,[[2,2],[3,3],[4,4],[5,5]])
assert(!cut({x:1,y:1},[0,0],1,im,new Map()))
console.log('space-cut OK')
