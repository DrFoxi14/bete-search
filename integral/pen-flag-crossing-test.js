'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-flag-crossing')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const mode of ['fork','crossing','row-bridge'])for(const reverse of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
	const base=node(14,32),mid=node(14,22),tip=node(14,16)
	const upper=add(base,mid,0),lower=add(mid,tip,0)
	nodes[mid].through.push([upper,lower])
	const masses=[],unexplained=[],items=[]
	function stroke(ids,claimed=true){
		const t={id:unexplained.length,kind:'trăsătură'}
		if(claimed)items.push(t)
		unexplained.push({...t,edges:ids,touches:{heads:[],stems:[],beams:[],barlines:[],masses:[],rows:[]}})
		return unexplained.at(-1)
	}
	let critical
	if(mode==='fork'){
		const v=node(14,11),tail=add(v,node(14,8),1),a=add(v,tip,1),b=add(tip,node(22,22),1)
		nodes[tip].through.push([a,b])
		nodes[v].through.push([a,tail])
		stroke([tail,a,b])
		stroke([add(v,node(25,15),2)])
		critical=v
	}else if(mode==='crossing'){
		const j=node(20,19),a=add(node(26,16),j,1),b=add(j,mid,1),c=add(mid,node(9,25),1)
		nodes[j].through.push([a,b])
		nodes[mid].through.push([b,c])
		stroke([a,b,c])
		stroke([add(tip,j,2)])
		stroke([add(j,node(26,25),3)])
		critical=mid
	}else{
		const root=node(15,16),inside=node(16,16),v=node(15,12),j=node(26,12),y=node(26,22)
		const mass={id:0,nodes:[tip,root,inside],runs:[]}
		for(const i of mass.nodes){
			nodes[i].masses.push(0)
			mass.runs.push([nodes[i].y,nodes[i].x,nodes[i].x])
		}
		masses.push(mass)
		items.push({kind:'masă',id:0})
		stroke([add(root,v,1)])
		stroke([add(inside,node(20,21),2)]).touches.rows.push([0,1])
		const a=add(node(6,12),v,4),bridge=add(v,j,4),b=add(j,node(34,12),4)
		nodes[v].through.push([a,bridge])
		nodes[j].through.push([bridge,b])
		edges[bridge].lineIds.push(3)
		stroke([add(j,y,3)],false)
		stroke([add(y,node(27,25),3)],false)
		add(y,node(34,22),5)
		critical=j
	}
	if(reverse)items.reverse()
	const xy=v=>[nodes[v].x,nodes[v].y]
	const s={id:0,heads:[0],staff:0,lineIds:[0],beams:[],headPoint:xy(base),freePoint:xy(tip)}
	const flag={kind:'steag-ambiguu',flags:mode==='crossing'?2:1,source:'separat',heads:[0],stems:[0],items}
	const r={signals:[flag],unexplained,stems:[s],heads:[{id:0,staff:0,stems:[0],duration:1}],
		staves:[{id:0,rows:[{lineIds:[4]},{lineIds:[5]}]}]}
	const input={res:{lines:[],graph:{nodes,edges,masses}},relations:r}
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const p=proofs[0]
	assert.equal(p.mode,mode)
	const pairs=nodes[critical].through
	nodes[critical].through=[]
	assert.equal(candidates(input,im).length,0)
	nodes[critical].through=pairs
	const [i,j]=edges[upper].points[3]
	im.v[Math.round(j)*size+Math.round(i)]=0
	assert.equal(candidates(input,im).length,0)
	im.v[Math.round(j)*size+Math.round(i)]=1
	const before=structuredClone(input)
	apply(input,p)
	assert.deepEqual(input.res,before.res)
	assert.deepEqual(r.signals.map(t=>t.flags),mode==='crossing'?[1]:[1,2])
	assert.deepEqual(r.signals[0].prior,before.relations.signals[0])
	assert.equal(r.heads[0].duration,null)
	cases++
}
console.log({cases})
