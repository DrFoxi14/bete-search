'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-bar-chain')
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
	const path=ports.slice(1).map((j,i)=>add(ports[i],j,i<6?0:11))
	for(const [i,j] of ports.entries()){
		const y=ys[i]
		const left=add(node(6,y),j,i+1)
		nodes[j].through.push([left,add(j,node(35,y),i+1)])
		if(i&&i<ports.length-1)nodes[j].through.push([path[i-1],path[i]])
	}
	const staff=(id,lines)=>({id,U0:0,S:4,rows:lines.map(k=>({lineIds:[k]}))})
	const b={id:0,lineIds:[reverse?11:0],U:20,staves:[reverse?1:0],u:{}}
	const input={res:{lines:[],graph:{nodes,edges}},relations:{signals:[],barlines:[b],
		staves:[staff(0,[1,2,3,4,5]),staff(1,[6,7,8,9,10])]}}
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const rows=input.relations.staves[1].rows
	;[rows[1],rows[2]]=[rows[2],rows[1]]
	assert.deepEqual(candidates(input,im),[])
	;[rows[1],rows[2]]=[rows[2],rows[1]]
	const v=im.v.slice()
	const [x,y]=nodes[ports[6]].pixels[0]
	v[y*size+x]=0
	assert.deepEqual(candidates(input,{...im,v}),[])
	apply(input,proofs[0])
	assert.equal(proofs[0].contacts.length,10)
	assert.deepEqual(b.staves,[0,1])
	assert.equal(b.multi,true)
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({cases})
