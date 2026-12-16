'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-bar-overlap')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const reverse of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const im={width:size,height:size,v:new Uint8Array(size*size)}
	const point=([x,y])=>{
		y+=lean*Math.floor(x/4)
		for(let i=0;i<turn;i++)[x,y]=[size-1-y,x]
		return [x,y]
	}
	const nodes=[],edges=[]
	function node(x,y){
		const [a,b]=point([x,y])
		nodes.push({id:nodes.length,x:a,y:b,pixels:[[a,b]],masses:[],through:[]})
		return nodes.at(-1).id
	}
	function add(a,b,k){
		const e=sampled({id:edges.length,a,b,lineIds:[k],points:[nodes[a],nodes[b]].map(n=>[n.x,n.y])})
		edges.push(e)
		for(const [x,y] of e.points)im.v[Math.round(y)*size+Math.round(x)]=1
		return e.id
	}
	const ys=[9,12,15,18,21,26,29,32,35,38]
	const ports=ys.map((y,i)=>node(20+i,y))
	const path=ports.slice(1).map((j,i)=>add(ports[i],j,0))
	for(const [i,j] of ports.entries()){
		const y=ys[i]
		const left=add(node(6,y),j,i+1)
		nodes[j].through.push([left,add(j,node(35,y),i+1)])
		if(i&&i<ports.length-1)nodes[j].through.push([path[i-1],path[i]])
	}
	const staff=(id,lines)=>({id,U0:0,S:4,rows:lines.map(k=>({lineIds:[k]}))})
	const tip=i=>[nodes[ports.at(i)].x,nodes[ports.at(i)].y]
	const s={id:0,staff:0,lineIds:[0],lineId:0,heads:[0],beams:[],headPoint:tip(0),freePoint:tip(-1)}
	const b={id:0,lineIds:[0],U:20,staves:[1]}
	const r={staves:[staff(0,[1,2,3,4,5]),staff(1,[6,7,8,9,10])],signals:[],barlines:[b],beams:[],beamGroups:[],
		stems:[s],heads:[{id:0,staff:0,stems:[0]}],links:{headStem:[{headId:0,stemId:0}]}}
	if(reverse)r.staves.reverse().forEach(t=>t.rows.reverse())
	const input={res:{lines:[],graph:{nodes,edges}},relations:r}
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const rows=r.staves[0].rows
	;[rows[1],rows[2]]=[rows[2],rows[1]]
	assert.equal(candidates(input,im).length,0)
	;[rows[1],rows[2]]=[rows[2],rows[1]]
	s.beams.push(1)
	assert.equal(candidates(input,im).length,0)
	s.beams.pop()
	b.lineIds=[99]
	assert.equal(candidates(input,im).length,0)
	b.lineIds=[0]
	const [x,y]=edges[path[4]].points[2]
	im.v[Math.round(y)*size+Math.round(x)]=0
	assert.equal(candidates(input,im).length,0)
	im.v[Math.round(y)*size+Math.round(x)]=1
	apply(input,proofs[0])
	assert.equal(r.stems.length,0)
	assert.deepEqual(r.signals[0].prior.stems,[s])
	assert.deepEqual(r.barlines,[b])
	cases++
}
console.log({cases})
