'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-row-circuit')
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
	const starts=[12,20,28].map(x=>node(x,14))
	const ends=[12,20,28].map(x=>node(x,20))
	add(node(5,14),starts[0],1)
	add(starts[2],node(34,14),1)
	const rail=[add(starts[0],starts[1],0),add(starts[1],starts[2],0)]
	nodes[starts[1]].through=[rail]
	const pair=reverse?[0,1]:[1,2]
	add(ends[pair[0]],ends[pair[1]],2)
	const stems=starts.map((j,i)=>{
		const k=add(j,ends[i],3+i)
		nodes[ends[i]].through=[[k,add(ends[i],node(12+i*8,26),3+i)]]
		const beams=pair.includes(i)?[0]:[]
		return {id:i,staff:0,lineIds:[3+i],heads:[i],beams,beamCount:beams.length}
	})
	const lines=[0,1,2,3,4,5].map(id=>({id,points:edges.filter(e=>e.lineIds.includes(id)).flatMap(e=>e.points)}))
	const res={graph:{nodes,edges},lines}
	const relations={stems,beamGroups:[pair],beams:[{id:0,lineIds:[2],stems:pair}],barlines:[],signals:[],links:{beamStem:[]},
		staves:[{id:0,rows:[{lineIds:[0,1]}]}]}
	const input={res,relations},get=()=>candidates(input,im)
	const [proof]=get()
	assert.deepEqual(proof.stems,[0,1,2])
	nodes[starts[1]].through=[]
	assert.deepEqual(get(),[])
	nodes[starts[1]].through=[rail]
	const prev=nodes[ends[1]].through
	nodes[ends[1]].through=[]
	assert.deepEqual(get(),[])
	nodes[ends[1]].through=prev
	apply(input,proof)
	assert.deepEqual(relations.beamGroups,[[0,1,2]])
	assert.deepEqual(get(),[])
	assert.deepEqual(stems.map(s=>s.alternatives[0].beamCount),reverse?[2,2,1]:[1,2,2])
	cases++
}
console.log({cases})
