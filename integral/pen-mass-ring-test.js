'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-mass-ring')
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
	const coords=[[24,8],[24,12],[24,18],[24,28],[20,28],[29,28],[16,34],[10,30],[10,26],[16,23],[5,12],[38,12],[5,18],[38,18]].map(point)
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
	add(3,4,1)
	add(3,5,1)
	add(4,6,1)
	add(6,7,1)
	add(8,9,2)
	add(9,4,2)
	add(10,1,3)
	add(1,11,3)
	add(12,2,4)
	add(2,13,4)
	nodes[1].through=[[0,1],[9,10]]
	nodes[2].through=[[1,2],[11,12]]
	nodes[3].through=[[3,4]]
	nodes[4].through=[[3,5]]
	nodes[7].masses=[0]
	nodes[8].masses=[0]
	const runs=[]
	for(let j=26;j<=30;j++){
		const [x,y]=point([10,j])
		im.v[y*size+x]=1
		runs.push([y,x,x])
	}
	const [x,y]=point([15,28])
	const faces=[{id:0,x,y,boundary:{edges:[5,6,7,8],masses:[0]},runs:[[y,x,x]]}]
	const masses=[{id:0,nodes:[7,8],runs}]
	const rows=[[3],[4],[],[],[]].map(lineIds=>({lineIds}))
	const u={kind:'trăsătură',id:0,edges:[0,1,2],staves:[0],touches:{heads:[],stems:[],beams:[],barlines:[]}}
	const input={res:{graph:{nodes,edges,faces,masses},lines},relations:{frame:{S:1},staves:[{id:0,rows}],heads:[],
		stems:[],barlines:[],symbols:[],beams:[],signals:[],unexplained:[u],links:{headStem:[]}}}
	const original=im.v.slice(),ps=candidates(input,im)
	assert.equal(ps.length,1)
	const copy=structuredClone(input)
	apply(copy,ps[0])
	assert.equal(copy.relations.heads[0].duration,null)
	assert.equal(copy.relations.heads[0].hollow,true)
	assert.deepEqual(candidates(copy,im),[])
	assert.deepEqual(im.v,original)
	nodes[3].through=[]
	assert.deepEqual(candidates(input,im),[])
	nodes[3].through=[[3,4]]
	im.v[y*size+x]=1
	assert.deepEqual(candidates(input,im),[])
	im.v.set(original)
	const [my,mx]=runs[2]
	im.v[my*size+mx]=0
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({massRings:cases})
