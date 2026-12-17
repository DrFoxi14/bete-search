'use strict'
const assert=require('node:assert/strict')
const {terminal}=require('./white-terminal')
const {support}=require('./white-band')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const sense of [1,-1]){
	const n=[-d[1]*sense,d[0]*sense],width=31
	const im={width,height:width,v:new Uint8Array(width*width)}
	const xy=(u,v)=>[15+d[0]*u+n[0]*v,15+d[1]*u+n[1]*v]
	const site=(u,v)=>{const [x,y]=xy(u,v);return {x,y}}
	const key=([x,y])=>x+y*width
	const draw=(u,v)=>{im.v[key(xy(u,v))]=255}
	const rows=[-6,6].map((v,id)=>({a:15*(n[0]+n[1])+v,b:0,lineIds:[id]}))
	const h={...site(0,0),id:1,staff:0,stems:[3]}
	const stem={id:3,heads:[1],lineIds:[8],beams:[]}
	const r={heads:[h],staves:[{id:0,rows}],frame:{d,n},beams:[],stems:[stem]}
	for(let u=0;u<=3;u++)draw(u,0)
	for(let v=0;v<=6;v++)draw(3,v)
	for(let u=-9;u<=9;u++)draw(u,6)
	const nodes=[[3,0],[3,6],[9,6]].map(([u,v],i)=>({
		...site(u,v),id:i,pixels:[xy(u,v)],kind:i===1?'junction':'end',degree:i===1?3:1
	}))
	const edges=[{id:0,a:0,b:1,lineIds:[8],points:[xy(3,0),xy(3,6)]},
		{id:1,a:1,b:2,lineIds:[1],points:[xy(3,6),xy(9,6)]}]
	const input={relations:r,res:{graph:{nodes,edges,masses:[]}}}
	const run=()=>terminal(input,im,h,{index:1,staff:0,cuts:[{line:0},{line:1}]})
	assert.equal(run().tip,0)
	for(const [u,v] of [[0,0],[1,0],[3,0],[3,4],[3,6]]){
		im.v[key(xy(u,v))]=0
		assert(!run())
		draw(u,v)
	}
	nodes[0].kind='junction'
	assert(!run())
	nodes[0].kind='end'
	const other={id:2,staff:0,stems:[4],...site(1,0)}
	r.heads.push(other)
	assert(!run())
	stem.beams=[5]
	r.beams=[{id:5,stems:[3,4]}]
	r.stems.push({id:4,heads:[2],beams:[5]})
	const links=()=>support(input,im,h,new Set()).links
	assert(!links().length)
	const {x,y}=other
	input.res.graph.masses.push({id:0,runs:[[y,x,x]]})
	assert.equal(links()[0].anchorMass,0)
	r.heads.push({...other,id:8})
	assert(!links().length)
	r.heads.pop()
	r.stems[1].beams=[]
	assert(!links().length)
}
console.log('white-terminal OK')
