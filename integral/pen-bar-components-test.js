'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-bar-components')
const {sampled}=require('./anchor-cycle')
let cases=0
for(const reverse of [false,true])for(const spur of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const im={width:64,height:64,v:new Uint8Array(4096)}
	const edges=[],nodes=[],rows=[],rail=[]
	function node(x,y){
		x+=lean*Math.floor(y/5)
		for(let i=0;i<turn;i++)[x,y]=[63-y,x]
		nodes.push({id:nodes.length,x,y,pixels:[[x,y]],masses:[],through:[]})
		return nodes.length-1
	}
	function add(a,b,line){
		if(reverse)[b,a]=[a,b]
		const e=sampled({id:edges.length,a,b,lineIds:[line],points:[nodes[a],nodes[b]].map(n=>[n.x,n.y])})
		for(const [x,y] of e.points)im.v[Math.round(y)*64+Math.round(x)]=255
		edges.push(e)
		return e.id
	}
	for(let i=0;i<5;i++){
		const y=12+i*9,j=node(26+i%2,y)
		nodes[j].through.push([add(node(14,y),j,i),add(j,node(42,y),i)])
		rows.push({lineIds:[i]})
		rail.push(j)
	}
	const path=rail.slice(1).map((v,i)=>add(rail[i],v,i<2?5:6))
	const stroke=(id,es)=>({id,edges:es,kind:'trăsătură',staves:[0],touches:{heads:[],stems:[],beams:[],barlines:[],masses:[]}})
	const strokes=[stroke(0,path.slice(0,2)),stroke(1,path.slice(2))]
	if(spur)strokes.push(stroke(2,[add(rail[2],node(29,34),7)]))
	if(reverse)strokes.reverse()
	const r={frame:{d:[[1,0],[0,1],[-1,0],[0,-1]][turn]},staves:[{id:0,rows,S:9,U0:0}],unexplained:strokes,
		stems:[],barlines:[],beams:[],signals:[],staffSignals:[],symbols:[]}
	const input={relations:r,res:{lines:[5,6].map(id=>({id,thickness:1,points:[]})),graph:{edges,nodes}}}
	if(!spur){
		for(const kind of ['ports','row-ends']){
			const stage=require('./pen-bar-'+kind)
			const copy=structuredClone(input),g=copy.res.graph
			if(kind==='ports'){
				for(const i of path)g.edges[i].lineIds=[5]
				copy.relations.staves[0].rows[2].lineIds=[8]
				assert.deepEqual(stage.candidates(copy,im),[])
				copy.relations.staves[0].rows[2].lineIds=[2]
			}else{
				for(const j of rail){
					const arm=g.edges[g.nodes[j].through[0][1]]
					arm.lineIds=[]
					g.nodes[j].through=[]
				}
			}
			const hits=stage.candidates(copy,im)
			assert.equal(hits.length,1,kind)
			const [x,y]=edges[path[1]].points[3].map(Math.round)
			im.v[x+y*64]=0
			assert.deepEqual(stage.candidates(copy,im),[])
			im.v[x+y*64]=255
			copy.relations.stems.push({lineIds:[5]})
			assert.deepEqual(stage.candidates(copy,im),[])
			copy.relations.stems.pop()
			stage.apply(copy,hits[0])
			assert.deepEqual(stage.candidates(copy,im),[])
		}
	}
	const found=candidates(input,im)
	assert.equal(found.length,1)
	const pt=edges[path[1]].points[3],k=Math.round(pt[0])+64*Math.round(pt[1])
	im.v[k]=0
	assert.deepEqual(candidates(input,im),[])
	im.v[k]=255
	r.stems.push({lineIds:[6]})
	assert.deepEqual(candidates(input,im),[])
	r.stems.pop()
	const keep=nodes[rail[2]].through
	nodes[rail[2]].through=[]
	assert.deepEqual(candidates(input,im),[])
	nodes[rail[2]].through=keep
	apply(input,found[0])
	assert.equal(r.barlines.length,1)
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({cases})
