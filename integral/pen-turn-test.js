'use strict'
const assert=require('node:assert/strict')
const {candidates}=require('./pen-turn')
function scene(turn,broken=false,returning=true){
	const size=32,v=new Uint8Array(size*size)
	const rotate=([x,y])=>{
		for(let i=0;i<turn;i++)[x,y]=[-y,x]
		return [x,y]
	}
	const point=(x,y)=>rotate([x,y]).map(i=>i+16)
	const nodes=[[-1,-1],[1,1],[-4,-4],[-3,5],[returning?1:-7,9],[-8,-4],[2,-4],[-8,5],[2,5]].map(([u,w],id)=>{
		const [x,y]=point(u,w)
		return {id,x,y,pixels:[[x,y]],degree:0,masses:id<2?[0]:[]}
	})
	const edges=[],lines=[]
	for(const [a,b] of [[0,2],[1,3],[3,4],[5,2],[2,6],[7,3],[3,8]]){
		const id=edges.length,points=[],s=nodes[a],t=nodes[b],n=Math.max(Math.abs(s.x-t.x),Math.abs(s.y-t.y))
		s.degree++
		t.degree++
		for(let i=0;i<=n;i++){
			const x=s.x+(t.x-s.x)*i/n,y=s.y+(t.y-s.y)*i/n
			points.push([x,y])
			v[y*size+x]=1
		}
		lines.push({id,points})
		edges.push({id,a,b,points,lineIds:[id]})
	}
	const runs=[]
	for(let y=15;y<=17;y++){
		runs.push([y,15,17])
		for(let x=15;x<=17;x++)v[y*size+x]=1
	}
	if(broken){
		const [x,y]=point(-1,3)
		v[y*size+x]=0
	}
	const graph={nodes,edges,masses:[{id:0,nodes:[0,1],runs}]}
	const relations={frame:{d:rotate([1,0]),n:rotate([0,1])},staves:[{id:0,rows:[{lineIds:[3,4]},{lineIds:[5,6]}]}],
		heads:[{id:0,x:16,y:16,stems:[0],staff:0}],
		stems:[{id:0,heads:[0],lineIds:[1],staff:0,beams:[],beamCount:0,headPoint:point(1,1),freePoint:point(-3,5)}],
		links:{headStem:[{headId:0,stemId:0}],beamStem:[],accidentalHead:[]},barlines:[],symbols:[],beams:[],beamGroups:[],
		signals:[{kind:'steag-ambiguu',heads:[0],stems:[0],items:[{kind:'trăsătură',id:0}]}],
		unexplained:[{kind:'trăsătură',id:0,edges:[2]}]}
	return candidates({res:{graph,lines},relations},{width:size,height:size,v})
}
for(let turn=0;turn<4;turn++){
	assert.equal(scene(turn).length,1)
	assert.deepEqual(scene(turn),scene(0))
	assert.deepEqual(scene(turn,true),[])
	assert.deepEqual(scene(turn,false,false),[])
}
