'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-flag-shared-row')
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
	const coords=[[4,12],[12,12],[12,32],[24,12],[36,12],[30,20],[26,29],[15,12],[13,12]].map(point)
	for(const merged of [false,true]){
		im.v.fill(0)
		const nodes=coords.map(([x,y],id)=>({x,y,id,degree:0,pixels:[[x,y]],masses:[],through:[]}))
		const edges=[]
		function add(a,b,...lineIds){
			const e=sampled({id:edges.length,a,b,lineIds,points:[coords[a],coords[b]]})
			edges.push(e)
			nodes[a].degree++
			nodes[b].degree++
			for(const [x,y] of e.points)im.v[Math.round(y)*size+Math.round(x)]=1
		}
		add(0,1,1)
		add(1,2,2)
		add(merged?7:1,3,1,3)
		add(3,4,...(merged?[1]:[3,4]))
		add(3,5,4)
		add(5,6,5)
		nodes[1].through=[[0,merged?6:2]]
		nodes[3].through=[[2,merged?4:3]]
		const masses=[]
		if(merged){
			add(1,8,1)
			const runs=[12,13,14,15].map(i=>{
				const [x,y]=point([i,12])
				im.v[y*size+x]=1
				return [y,x,x]
			})
			masses.push({id:0,nodes:[1,7,8],runs})
			for(const i of [1,7,8])nodes[i].masses=[0]
		}
		const input={res:{lines:[],graph:{nodes,edges,masses}},relations:{
			frame:{d:[[1,0],[0,1],[-1,0],[0,-1]][turn]},signals:[],beams:[],barlines:[],staves:[{id:0,rows:[{lineIds:[1]}]}],
			unexplained:[{kind:'trăsătură',id:0,edges:merged?[2,4,5]:[4,5]}],
			heads:[{id:0,hollow:false,stems:[0],duration:1}],stems:[{id:0,heads:[0],staff:0,lineIds:[2],freePoint:coords[1],beams:[]}]}}
		const proofs=candidates(input,im)
		assert.equal(proofs.length,1)
		input.relations.stems.push({id:1,heads:[],staff:0,lineIds:[9],freePoint:point([19,12])})
		assert.deepEqual(candidates(input,im),[])
		input.relations.stems.pop()
		nodes[6].masses=[1]
		assert.deepEqual(candidates(input,im),[])
		nodes[6].masses=[]
		apply(input,proofs[0])
		assert.equal(input.relations.heads[0].duration,null)
		assert.deepEqual(candidates(input,im),[])
		cases++
	}
}
console.log({cases})
