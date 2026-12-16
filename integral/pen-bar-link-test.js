'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-bar-link')
const system=require('./pen-bar-system')
const {project,conflicts}=require('./score-system-bars')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const terminal of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
		if(!terminal)nodes[j].through.push([left,add(j,node(35,y),i+1)])
		if(i&&i<ports.length-1)nodes[j].through.push([path[i-1],path[i]])
	}
	const staff=(id,lines)=>({id,U0:0,S:4,rows:lines.map(k=>({lineIds:[k]}))})
	const b={id:0,lineIds:[0],U:20,staves:[0],u:{}}
	const input={res:{lines:[],graph:{nodes,edges}},relations:{signals:[],barlines:[b],
		staves:[staff(0,[1,2,3,4,5]),staff(1,[6,7,8,9,10])]}}
	const d=[[1,0],[0,1],[-1,0],[0,-1]][turn]
	input.relations.frame={d}
	const [hx,hy]=point([9,33])
	b.U=nodes[ports[0]].x*d[0]+nodes[ports[0]].y*d[1]
	input.relations.heads=[]
	assert.deepEqual(system.candidates(input,im),[])
	input.relations.heads.push({staff:1,x:hx,y:hy})
	const extra=system.candidates(input,im)
	assert.equal(extra.length,1)
	assert.deepEqual(extra[0].walks[0].order,ports)
	const alt=project(input.relations,extra)
	assert.deepEqual(alt.barlines[0].staves,[0,1])
	assert.deepEqual(b.staves,[0])
	assert.deepEqual(system.candidates({...input,relations:alt},im),[])
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const rows=input.relations.staves[1].rows
	;[rows[1],rows[2]]=[rows[2],rows[1]]
	assert.deepEqual(candidates(input,im),[])
	assert.deepEqual(system.candidates(input,im),[])
	;[rows[1],rows[2]]=[rows[2],rows[1]]
	const v=im.v.slice()
	const [x,y]=nodes[ports[6]].pixels[0]
	v[y*size+x]=0
	assert.deepEqual(candidates(input,{...im,v}),[])
	assert.deepEqual(system.candidates(input,{...im,v}),[])
	apply(input,proofs[0])
	assert.equal(proofs[0].terminal,terminal)
	assert.deepEqual(b.staves,[0,1])
	assert.equal(b.multi,true)
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({cases})

const ticks=2n**60n
const sides=[[ticks,ticks+4n],[ticks],[ticks+1n,ticks+2n]].map((values,staff)=>({
	staff,bars:[5,9],options:values.map(t=>({ticks:String(t)}))
}))
const groups=conflicts({sides,parallel:[{ids:[0,1,2],ticks:[]}]})
assert.deepEqual(groups[0].requests,[{id:2,staff:2,target:String(ticks),
	witnesses:[{side:0,option:0},{side:1,option:0}],deltas:['-1','-2']}])
assert.deepEqual(conflicts({sides,parallel:[{ids:[0,1],ticks:[String(ticks)]}]}),[])
