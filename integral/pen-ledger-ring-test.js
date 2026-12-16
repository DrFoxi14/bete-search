'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-ledger-ring')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const im={width:size,height:size,v:new Uint8Array(size*size)}
	const point=([x,y])=>{
		y+=lean*Math.floor(x/4)
		for(let i=0;i<turn;i++)[x,y]=[size-1-y,x]
		return [x,y]
	}
	const coords=[[24,8],[24,12],[24,18],[24,24],[24,34],[12,34],[18,29],[18,39],[5,34],[34,34],[8,24],[34,24],[3,12],[38,12],[3,18],[38,18]].map(point)
	const nodes=coords.map(([x,y],id)=>({x,y,id,pixels:[[x,y]],degree:0,masses:[],through:[]}))
	const edges=[],lines=[]
	function add(a,b,k){
		const e=sampled({id:edges.length,a,b,lineIds:[k],points:[coords[a],coords[b]]})
		edges.push(e)
		for(const [x,y] of e.points)im.v[Math.round(y)*size+Math.round(x)]=1
		nodes[a].degree++
		nodes[b].degree++
		if(!lines[k])lines[k]={id:k,points:[]}
		lines[k].points.push(...e.points)
	}
	add(0,1,0)
	add(1,2,0)
	add(2,3,0)
	add(3,4,0)
	add(4,5,1)
	add(5,6,2)
	add(6,4,2)
	add(5,7,3)
	add(7,4,3)
	add(8,5,1)
	add(4,9,1)
	add(10,3,4)
	add(3,11,4)
	add(12,1,5)
	add(1,13,5)
	add(14,2,6)
	add(2,15,6)
	nodes[1].through=[[0,1],[13,14]]
	nodes[2].through=[[1,2],[15,16]]
	nodes[3].through=[[2,3],[11,12]]
	nodes[4].through=[[4,10]]
	nodes[5].through=[[4,9]]
	const faces=[31,37].map((level,id)=>{
		const [x,y]=point([18,level])
		return {x,y,id,boundary:{edges:id?[4,7,8]:[4,5,6],masses:[]},runs:[[y,x,x]]}
	})
	const rows=[[],[],[],[5],[6]].map(lineIds=>({lineIds}))
	const unexplained=[[0,1,2,3],[4,9,10],[11,12]].map((edges,id)=>({id,kind:'trăsătură',
		edges,staves:id?[]:[0],touches:{heads:[],stems:[],beams:[],barlines:[]}}))
	const d=[[1,0],[0,1],[-1,0],[0,-1]][turn]
	const input={res:{graph:{nodes,edges,faces,masses:[]},lines},relations:{frame:{d,S:1},staves:[{id:0,rows}],
		stems:[],heads:[],symbols:[],beams:[],barlines:[],unexplained,signals:[],links:{headStem:[]}}}
	const original=im.v.slice(),ps=candidates(input,im)
	assert.equal(ps.length,1)
	const copy=structuredClone(input)
	apply(copy,ps[0])
	assert.equal(copy.relations.heads[0].duration,null)
	assert.equal(copy.relations.unexplained.filter(u=>u.class==='linie-suplimentară').length,2)
	assert.deepEqual(candidates(copy,im),[])
	assert.deepEqual(im.v,original)
	nodes[1].through=[]
	assert.deepEqual(candidates(input,im),[])
	nodes[1].through=[[0,1],[13,14]]
	const {x,y}=faces[0]
	im.v[y*size+x]=1
	assert.deepEqual(candidates(input,im),[])
	im.v.set(original)
	faces[1].boundary.edges.pop()
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({ledgerRings:cases})
