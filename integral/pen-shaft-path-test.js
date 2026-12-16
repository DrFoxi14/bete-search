'use strict'
const assert=require('node:assert/strict')
const {paths}=require('./pen-shaft-path')
for(let turn=0;turn<4;turn++)for(const reverse of [false,true]){
	const point=([x,y])=>{
		for(let i=0;i<turn;i++)[x,y]=[8-y,x]
		return [x,y]
	}
	const shaft=[[2,1],[3,2],[4,3],[5,4],[4,5],[3,6],[2,7]].map(point)
	const row=Array.from({length:9},(_,i)=>point([i,4]))
	const edges=[shaft.slice(0,4),shaft.slice(3),row.slice(0,6),row.slice(5)].map((points,id)=>({
		id,a:[0,1,3,1][id],b:[1,2,1,4][id],points,lineIds:[Number(id>=2)]
	}))
	const nodes=[shaft[0],shaft[3],shaft.at(-1),row[0],row.at(-1)].map(([x,y],id)=>({
		id,x,y,pixels:[[x,y]],degree:id===1?4:1,through:id===1?[[0,1],[2,3]]:[]
	}))
	const route=reverse?shaft.slice().reverse():shaft
	const [x1,y1]=route[0],[x2,y2]=route.at(-1)
	const input={res:{graph:{nodes,edges},lines:[{id:0,points:shaft},{id:1,points:row}]},
		relations:{stems:[{id:0,x1,y1,x2,y2,lineIds:[0]}]}}
	const im={width:9,height:9,v:new Uint8Array(81)}
	for(const [x,y] of [...row,...shaft])im.v[9*y+x]=1
	const original=im.v.slice()
	assert.deepEqual(paths(input,im).map(p=>p.pixels),[route])
	assert.deepEqual(im.v,original)
	for(const [x,y] of shaft){
		const v=original.slice()
		v[9*y+x]=0
		assert.deepEqual(paths(input,{...im,v}),[])
	}
	nodes[1].through=[]
	assert.deepEqual(paths(input,im),[])
	nodes[1].through=[[0,1],[2,3]]
	for(let i=1;i<=7;i++){
		const [x,y]=point([2,i])
		im.v[9*y+x]=1
	}
	assert.deepEqual(paths(input,im),[])
}
console.log('Rotated and reversed paths, gaps, ambiguous crossings and supported chords OK')
