'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-bar-reach')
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
	const nodes=[],edges=[]
	function node(x,y){
		const [a,b]=point([x,y])
		nodes.push({id:nodes.length,x:a,y:b,pixels:[[a,b]],through:[]})
		return nodes.at(-1).id
	}
	function add(a,b,k){
		const e=sampled({id:edges.length,a,b,lineIds:[k],points:[nodes[a],nodes[b]].map(n=>[n.x,n.y])})
		edges.push(e)
		for(const [x,y] of e.points)im.v[Math.round(y)*size+Math.round(x)]=1
		return e.id
	}
	const ys=[8,17,21,25,29]
	const ports=ys.map((y,i)=>node(20+i,y))
	const path=ports.slice(1).map((j,i)=>add(ports[i],j,0))
	for(const [i,j] of ports.entries()){
		const y=ys[i]
		nodes[j].through.push([add(node(6,y),j,i+1),add(j,node(35,y),i+1)])
		if(i&&i<ports.length-1)nodes[j].through.push([path[i-1],path[i]])
	}
	const staff=(id,lines)=>({id,U0:0,S:4,rows:lines.map(k=>({lineIds:[k]}))})
	const b={id:0,lineIds:[0],U:20,staves:[0,1],u:{}}
	const input={res:{lines:[],graph:{nodes,edges}},relations:{signals:[],barlines:[b],
		staves:[staff(0,[10,11,12,13,14]),staff(1,[6,7,8,9,1]),staff(2,[2,3,4,5,15])]}}
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const rows=input.relations.staves[2].rows
	;[rows[1],rows[2]]=[rows[2],rows[1]]
	assert.deepEqual(candidates(input,im),[])
	;[rows[1],rows[2]]=[rows[2],rows[1]]
	const v=im.v.slice()
	const [x,y]=nodes[ports[2]].pixels[0]
	v[y*size+x]=0
	assert.deepEqual(candidates(input,{...im,v}),[])
	apply(input,proofs[0])
	assert.deepEqual(b.staves,[0,1,2])
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({cases})
const {project}=require('./score-time-support')
const event={kind:'stem',ref:0,choices:[{ticks:'8'},{ticks:'16'}],retained:[0,1]}
const model={vars:[event,{...event,ref:1}]}
const side={ids:[0],options:[{picks:[0]},{picks:[1]}]}
const solution=pick=>({intervals:[{support:[[pick],[pick]]}]})
const chain={ids:[0],solutions:[solution(0),solution(1)]}
const v={timeline:{chains:[chain]},systems:[{sides:[0,1]}],sides:[side,side]}
const read=()=>project(model,v).events
assert.deepEqual(read().map(t=>t.status),['ambiguous','outside'])
chain.solutions.pop()
assert.equal(read()[0].status,'fixed-under-assumptions')
assert.equal(read()[0].duration,null)
assert.deepEqual(read()[0].retained,[0,1])
chain.solutions[0].intervals[0].support[1].push(1)
assert.throws(read,/Inconsistent support/)
chain.solutions=[]
assert.equal(read()[0].status,'conflict')
