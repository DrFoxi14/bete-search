'use strict'
const assert=require('assert/strict')
const {rimPaths}=require('./ink-rim-paths')
let checks=0
for(const swap of [false,true])for(const sx of [-1,1])for(const sy of [-1,1]){
	const size=21,im={width:size,height:size,v:new Uint8Array(size*size)}
	const point=(x,y)=>swap?[10+sy*y,10+sx*x]:[10+sx*x,10+sy*y]
	const pixel=(x,y)=>{
		const [a,b]=point(x,y)
		return a+b*size
	}
	const line=(a,b)=>({points:[point(...a),point(...b)]})
	const carrier=line([-9,0.5],[9,0.5]),trace=line([-2,0.5],[2,0.5])
	const arcs=[-7,7].flatMap(x=>[line([x,0],[x,-6]),line([x,1],[x,7])])
	for(let x=-9;x<=9;x++)for(const y of [0,1])im.v[pixel(x,y)]=1
	for(const x of [-7,7])for(let y=-6;y<=7;y++)im.v[pixel(x,y)]=1
	const check=expected=>{
		const before=im.v.slice()
		const actual=rimPaths(carrier,trace,arcs,im).sort((a,b)=>a[0]-b[0])
		assert.deepEqual(actual,expected)
		assert.deepEqual(im.v,before)
		carrier.points.reverse()
		trace.points.reverse()
		checks++
	}
	check([])
	for(let x=0;x<7;x++)im.v[pixel(x,-1)]=1
	check([[2]])
	for(let x=0;x<7;x++)im.v[pixel(x,2)]=1
	check([[2],[3]])
	im.v[pixel(4,2)]=0
	check([[2]])
	for(let x=-6;x<=0;x++)im.v[pixel(x,2)]=1
	check([[1],[2]])
	for(let x=-6;x<=0;x++)im.v[pixel(x,-1)]=1
	check([[0,2],[1]])
}
console.log({checks})
