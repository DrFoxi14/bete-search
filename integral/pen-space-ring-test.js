'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-space-ring')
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
	const coords=[[24,7],[24,10],[24,16],[24,20],[21,22],[27,22],[18,26],[12,31],[18,36],[24,31],[4,10],[38,10],[4,16],[38,16],[4,26],[38,26],[4,36],[38,36]].map(point)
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
	add(3,5,0)
	add(6,7,1)
	add(7,8,1)
	add(8,9,1)
	add(9,6,1)
	const rows=[{a:0,b:0,lineIds:[]}]
	for(const [i,v] of [1,2,6,8].entries()){
		nodes[v].through.push([edges.length,edges.length+1])
		add(10+i*2,v,i+2)
		add(v,11+i*2,i+2)
		rows.push({a:[10,16,26,36][i],b:lean/4,lineIds:[i+2]})
	}
	nodes[1].through.push([0,1])
	nodes[2].through.push([1,2])
	const [x,y]=point([18,31]),[mx,my]=point([32,31])
	im.v[my*size+mx]=1
	const faces=[{id:0,x,y,boundary:{edges:[5,6,7,8],masses:[]},runs:[[y,x,x]]}]
	const masses=[{id:0,x:mx,y:my,runs:[[my,mx,mx]],nodes:[]}]
	const signals=[{kind:'punct-ambiguu',source:'pen-unassigned-dot',staff:0,items:[{kind:'masă',id:0}],heads:[],stems:[]}]
	const u={kind:'trăsătură',id:0,edges:[0,1,2],staves:[0],touches:{heads:[],stems:[],beams:[],barlines:[],masses:[]}}
	const d=[[1,0],[0,1],[-1,0],[0,-1]][turn],n=[-d[1],d[0]]
	const origin=point([0,0]),U=([a,b])=>a*d[0]+b*d[1]
	for(const row of rows)row.a+=origin[0]*n[0]+origin[1]*n[1]-row.b*U(origin)
	const input={res:{graph:{nodes,edges,faces,masses},lines},relations:{frame:{d,n,S:1},staves:[{id:0,rows}],heads:[],
		stems:[],barlines:[],symbols:[],beams:[],signals,unexplained:[u],links:{headStem:[]}}}
	const original=im.v.slice(),ps=candidates(input,im)
	assert.equal(ps.length,1)
	assert.equal(ps[0].dot,0)
	const copy=structuredClone(input)
	apply(copy,ps[0])
	assert.equal(copy.relations.stems[0].headPoint,null)
	assert.equal(copy.relations.heads[0].duration,null)
	assert.deepEqual(copy.relations.signals[0].heads,[0])
	assert.deepEqual(candidates(copy,im),[])
	assert.deepEqual(im.v,original)
	input.relations.barlines.push({staves:[0],U:U(point([28,30]))})
	assert.equal(candidates(input,im)[0].dot,undefined)
	input.relations.barlines[0].U=U(point([20,30]))
	assert.deepEqual(candidates(input,im),[])
	input.relations.barlines=[]
	im.v[y*size+x]=1
	assert.deepEqual(candidates(input,im),[])
	im.v.set(original)
	faces[0].boundary.edges.pop()
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({spaceRings:cases})
