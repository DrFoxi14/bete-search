'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-beam-fringe')
const {sampled}=require('./anchor-cycle')
let cases=0
for(const attached of [false,true])for(const reverse of [false,true])for(const bend of [-1,0,1])for(let turn=0;turn<4;turn++){
	const im={width:72,height:72,v:new Uint8Array(72*72)},nodes=[],edges=[]
	function pt(x,y){
		for(let i=0;i<turn;i++)[x,y]=[71-y,x]
		return [x,y]
	}
	const pixel=([x,y])=>Math.round(x)+72*Math.round(y)
	function node([x,y]){
		const id=nodes.length
		nodes.push({x,y,id,pixels:[[x,y]],masses:[]})
		im.v[pixel([x,y])]=255
		return id
	}
	function edge(a,b,line){
		if(reverse)[a,b]=[b,a]
		const e=sampled({id:edges.length,a,b,lineIds:[line],points:[a,b].map(i=>[nodes[i].x,nodes[i].y])})
		for(const p of e.points)im.v[pixel(p)]=255
		edges.push(e)
	}
	const stems=[],ends=[]
	for(const x of (attached?[8,20,32,44,56]:[8,20,32])){
		const id=stems.length,linked=id>=3
		const headPoint=pt(x,9),freePoint=pt(x,linked?50:30+bend*id)
		ends.push(node(freePoint))
		edge(node(headPoint),ends[id],id)
		stems.push({id,staff:0,dir:'jos',heads:[id],headPoint,freePoint,lineIds:[id],beams:linked?[0]:[],beamCount:Number(linked)})
	}
	const leaf=node(pt(12,46)),joint=node(pt(24,46+4*bend)),last=attached?ends[3]:node(pt(29,48))
	const path=[edges.length,edges.length+1]
	edge(leaf,joint,9)
	edge(joint,last,9)
	if(attached)edge(last,ends[4],9)
	const d=[[1,0],[0,1],[-1,0],[0,-1]][turn],n=[-d[1],d[0]]
	const heads=stems.map(s=>({id:s.id,stems:[s.id],duration:1}))
	const r={heads,frame:{d,n},stems,staves:[{id:0,rows:[]}],signals:[],symbols:[],barlines:[],
		beams:attached?[{id:0,lineIds:[9],stems:[3,4]}]:[],
		unexplained:attached?[]:[{kind:'trăsătură',staves:[0],edges:path,lineIds:[9],touches:{heads:[],stems:[],beams:[],barlines:[],masses:[]}}]}
	const input={relations:r,res:{lines:[],graph:{nodes,edges}}}
	const found=candidates(input,im)
	assert.equal(found.length,1)
	assert.deepEqual(new Set(found[0].stems),new Set([0,1,2]))
	const [x,y]=pt(16,10)
	r.barlines.push({U:x*d[0]+y*d[1],staves:[0]})
	assert.deepEqual(candidates(input,im),[])
	r.barlines.pop()
	const cut=pixel(edges[path[0]].points[5])
	im.v[cut]=0
	assert.deepEqual(candidates(input,im),[])
	im.v[cut]=255
	const before=structuredClone(r.stems)
	apply(input,found[0])
	assert.deepEqual(r.stems,before)
	assert(heads.every(h=>h.duration===(h.id<3?null:1)))
	assert(r.signals.at(-1).prior.every(h=>h.duration===1))
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({cases})
