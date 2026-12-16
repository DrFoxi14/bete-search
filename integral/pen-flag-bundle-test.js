'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-flag-bundle')
const {sampled}=require('./anchor-cycle')
const size=48
let cases=0
for(const mode of ['shaft-order','row-return','mass-return','unresolved'])for(const reverse of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
	const base=node(14,32),mid=node(14,23),tip=node(14,14)
	add(base,mid,0)
	add(mid,tip,0)
	const masses=[],unexplained=[],items=[]
	function stroke(ids){
		const t={id:items.length,kind:'trăsătură'}
		items.push(t)
		unexplained.push({...t,edges:ids,touches:{heads:[],stems:[0],beams:[],barlines:[]}})
	}
	const outer=node(28,14),inner=node(20,21)
	const root=mode==='shaft-order'?mid:tip
	const innerEdge=add(root,inner,1)
	stroke([innerEdge])
	let first=tip
	if(mode==='mass-return'){
		const a=node(14,10),b=node(16,10)
		stroke([add(tip,a,2)])
		const runs=[]
		for(let x=14;x<=16;x++){
			const [i,j]=point([x,10])
			im.v[j*size+i]=1
			runs.push([j,i,i])
		}
		masses.push({id:0,nodes:[a,b],runs})
		nodes[a].masses=[0]
		nodes[b].masses=[0]
		items.push({id:0,kind:'masă'})
		add(b,node(30,10),5)
		add(inner,node(22,21),4)
		add(outer,node(33,14),4)
		first=b
	}
	const arc=node(24,12)
	stroke([add(first,arc,3),add(arc,outer,3),add(outer,node(31,20),3)])
	if(mode==='row-return'){
		add(tip,node(7,14),4)
		add(outer,node(34,14),4)
	}
	if(reverse)items.reverse()
	const xy=v=>[nodes[v].x,nodes[v].y]
	const s={id:0,heads:[0],staff:0,lineIds:[0],beams:[],headPoint:xy(base),freePoint:xy(tip)}
	const flag={kind:'steag-ambiguu',flags:1,source:'separat',heads:[0],stems:[0],items}
	const r={signals:[flag],unexplained,stems:[s],heads:[{id:0,staff:0,stems:[0],duration:1}],
		staves:[{id:0,rows:[{lineIds:[4]},{lineIds:[5]}]}]}
	const input={res:{lines:[],graph:{nodes,edges,masses}},relations:r}
	const proofs=candidates(input,im)
	cases++
	if(mode==='unresolved'){
		assert.equal(proofs.length,0)
		continue
	}
	assert.equal(proofs.length,1)
	const p=proofs[0]
	assert.equal(p.mode,mode)
	assert.deepEqual(p.arms[1].edges,[innerEdge])
	const [i,j]=edges[innerEdge].points[3]
	im.v[Math.round(j)*size+Math.round(i)]=0
	assert.equal(candidates(input,im).length,0)
	im.v[Math.round(j)*size+Math.round(i)]=1
	r.signals.push({kind:'punct-ambiguu',items:[items[0]]})
	assert.equal(candidates(input,im).length,0)
	r.signals.pop()
	if(masses.length){
		const [y,x]=masses[0].runs[1]
		im.v[y*size+x]=0
		assert.equal(candidates(input,im).length,0)
		im.v[y*size+x]=1
	}
	const before=structuredClone(input)
	apply(input,p)
	assert.deepEqual(input.res,before.res)
	assert.deepEqual(r.signals.map(t=>t.flags),[1,2])
	assert.deepEqual(r.signals[0].prior,before.relations.signals[0])
	assert.equal(r.heads[0].duration,null)
}
console.log({cases})
