'use strict'
const assert=require('node:assert/strict')
const {crossing}=require('./white-crossing')
const {isolatedSite}=require('./white-island')
const {mapPaper}=require('./white-map')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const sense of [1,-1]){
	const n=[-d[1]*sense,d[0]*sense],width=31
	const im={width,height:width,v:new Uint8Array(width*width)}
	const xy=(u,v)=>[15+d[0]*u+n[0]*v,15+d[1]*u+n[1]*v]
	const key=([x,y])=>x+y*width
	const draw=(u,v,value=255)=>{im.v[key(xy(u,v))]=value}
	const rows=[-6,6].map((v,id)=>({a:15*(n[0]+n[1])+v,b:0,lineIds:[id]}))
	const h={x:15,y:15,id:1,staff:0,stems:[3]}
	const stem={id:3,heads:[1],lineIds:[8],beams:[]}
	const r={heads:[h],staves:[{id:0,rows}],frame:{d,n},beams:[],stems:[stem]}
	for(let v=-6;v<=6;v++)for(const u of [-9,9])draw(u,v)
	for(let u=-9;u<=9;u++)for(const v of [-6,6])draw(u,v)
	for(let v=0;v<=10;v++)draw(3,v)
	draw(0,0)
	const nodes=[[3,0],[3,6],[9,6],[3,10]].map(([u,v],id)=>{
		const [x,y]=xy(u,v)
		return {x,y,id,pixels:[[x,y]],kind:id===1?'junction':'end',degree:id===1?4:1}
	})
	const edges=[[0,1,8],[1,2,1],[1,3,8]].map(([a,b,line],id)=>({
		id,a,b,lineIds:[line],points:[nodes[a].pixels[0],nodes[b].pixels[0]]
	}))
	const input={relations:r,res:{graph:{nodes,edges,masses:[]}}}
	const t={staff:0,index:1}
	const site=()=>{
		const atlas=mapPaper(im)
		return isolatedSite(input,im,atlas,h,{...t,region:atlas.labels[key(xy(-1,0))]})
	}
	const through=()=>crossing(input,im,h,t)
	assert.equal(site().area,1)
	assert(!through())
	draw(3,6,0)
	assert(!site())
	draw(3,6)
	draw(1,1)
	draw(2,1)
	assert(!site())
	assert.equal(through().tip,3)
	for(const [u,v] of [[1,1],[3,5],[3,6],[3,9],[3,10]]){
		draw(u,v,0)
		assert(!through())
		draw(u,v)
	}
	edges[2].lineIds=[9]
	assert(!through())
}
console.log('white-boundary OK')
