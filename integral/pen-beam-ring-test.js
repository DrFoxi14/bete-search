'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-beam-ring')
const size=24
for(let turn=0;turn<4;turn++)for(const slope of [-1,0,1]){
	function point(x,y){
		y+=slope*Math.floor((x-5)/2)
		for(let i=0;i<turn;i++)[x,y]=[size-1-y,x]
		return [x,y]
	}
	const im={width:size,height:size,v:new Uint8Array(size*size)}
	const ink=([x,y])=>{im.v[y*size+x]=1}
	const runs=points=>points.map(([x,y])=>[y,x,x])
	const sides=[5,15].map(x=>Array.from({length:7},(_,i)=>point(x,i+8)))
	const arcs=[8,14].map(y=>Array.from({length:11},(_,i)=>point(i+5,y)))
	const paper=[]
	for(let x=6;x<15;x++)for(let y=9;y<14;y++)paper.push(point(x,y))
	for(const pts of [...sides,...arcs])pts.forEach(ink)
	const nodes=[...arcs.flatMap(pts=>[pts[0],pts.at(-1)])].map(([x,y],id)=>({id,x,y,masses:[id%2],pixels:[[x,y]]}))
	const edges=arcs.map((points,id)=>({id,points,a:2*id,b:2*id+1,lineIds:[id]}))
	const masses=sides.map((pts,id)=>({id,runs:runs(pts)}))
	const faces=[{id:0,boundary:{masses:[0,1],edges:[0,1]},runs:runs(paper)}]
	const beams=[0,1].map(id=>({id,lineIds:[id],stems:[0,1]}))
	const stems=[0,1].map(id=>({id,lineIds:[id+2],heads:[id],beams:[0,1],beamCount:2,alternatives:[],freePoint:sides[id][0]}))
	const input={res:{graph:{edges,nodes,masses,faces},lines:arcs.map((points,id)=>({id,points}))},
		relations:{beams,stems,heads:[0,1].map(id=>({id,duration:0.25})),signals:[]}}
	const original=im.v.slice(),proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const copy=structuredClone(input)
	apply(copy,proofs[0])
	assert(copy.relations.heads.every(h=>h.duration===null))
	assert(copy.relations.stems.every(s=>s.beamCount===2&&s.alternatives.some(t=>t.beamCount===1)))
	assert.deepEqual(im.v,original)
	for(const [x,y] of [arcs[0][4],arcs[1][6],sides[0][3],sides[1][4],paper[0]]){
		const v=original.slice()
		v[y*size+x]^=1
		assert.deepEqual(candidates(input,{...im,v}),[])
	}
	stems[1].freePoint=stems[0].freePoint
	assert.deepEqual(candidates(input,im),[])
}
console.log('12 rotated and inclined rings, interrupted paths, filled paper and shared tip OK')
