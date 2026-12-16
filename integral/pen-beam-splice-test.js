'use strict'
const assert=require('node:assert/strict')
const {sampled}=require('./anchor-cycle')
const {candidates,apply}=require('./pen-beam-splice')
const {resolve}=require('./score-system')
const {side}=require('./score-voices')
let cases=0
for(const continuation of [false,true])for(const reverse of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const im={width:80,height:80,v:new Uint8Array(6400)},nodes=[],edges=[]
	function node(x,y){
		x+=lean*Math.floor(y/5)
		for(let i=0;i<turn;i++)[x,y]=[79-y,x]
		const id=nodes.length
		nodes.push({id,x,y,pixels:[[x,y]]})
		return id
	}
	const xy=i=>nodes[i].pixels[0]
	function edge(a,b,...lineIds){
		if(reverse)[a,b]=[b,a]
		const e=sampled({id:edges.length,a,b,lineIds,points:[xy(a),xy(b)]})
		for(const [x,y] of e.points)im.v[Math.round(y)*80+Math.round(x)]=255
		edges.push(e)
	}
	const tips=[node(14,24),node(34,20),node(57,30)],joint=node(54,16)
	const bottom=[node(14,46),node(38,51),node(60,55)]
	for(const [i,t] of tips.entries())edge(t,bottom[i],i)
	edge(tips[0],tips[1],3)
	if(continuation){
		edge(tips[1],joint,3,5)
		edge(joint,tips[2],5,2)
	}else edge(tips[1],tips[2],3)
	const heads=bottom.map((j,id)=>({id,x:nodes[j].x,y:nodes[j].y,staff:0,hollow:false,stems:[id]}))
	const stems=tips.map((j,id)=>({id,staff:0,lineIds:[id],heads:[id],freePoint:xy(j),beams:id===2?[]:[0,1],beamCount:id===2?0:2}))
	const beams=[0,1].map(id=>({id,stems:[0,1],lineIds:[3+id]}))
	const r={frame:{d:[[1,0],[0,1],[-1,0],[0,-1]][turn]},staves:[],barlines:[],symbols:[],signals:[],heads,stems,beams}
	const input={res:{lines:[],graph:{nodes,edges}},relations:r}
	const ps=candidates(input,im)
	assert.equal(ps.length,1)
	const [p]=ps
	assert.equal(p.stem,2)
	assert.equal(p.edges.length,continuation?2:1)
	const mid=edges[p.edges[0]].points
	const [x,y]=mid[Math.floor(mid.length/2)].map(Math.round)
	im.v[y*80+x]=0
	assert.deepEqual(candidates(input,im),[])
	im.v[y*80+x]=255
	apply(input,p)
	assert.deepEqual(candidates(input,im),[])
	assert.deepEqual(stems[2].beams,[])
	const strict=resolve(input,false,false),m=resolve(input,true,true)
	assert.deepEqual(strict.vars.find(t=>t.kind==='stem'&&t.ref===2).choices.map(q=>q.count),[0])
	const events=m.vars.flatMap((v,i)=>v.kind==='stem'?[i]:[])
	const s=side(m,0,events,true)
	const combos=s.options.map(o=>{
		const selected=s.ids.map((i,k)=>m.vars[i].choices[o.picks[k]])
		const selectedTracks=selected.filter(q=>q.splice?.includes(2))
		const stem=selected[s.ids.indexOf(events[2])]
		assert.equal(stem.count,selectedTracks.length)
		assert.equal(stem.unlinked,stem.count)
		return selected.map(q=>Number(!!q.splice)).slice(0,2).join('')
	})
	assert.deepEqual(combos.sort(),['00','01','10'])
	cases++
}
console.log({cases})
