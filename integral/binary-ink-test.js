'use strict'
const assert=require('node:assert/strict')
const engine=require('../test/parity/engine-cpp')
const {circuits}=require('./ink-paper-circuits')
const {mapPaper}=require('./white-map')
engine.checkFresh()
const width=240,height=180
const gray=new Float32Array(width*height).fill(1)
for(let x=10;x<230;x++)for(let y=10;y<170;y++){
	if(x===10||x===229||y===10||y===169||x===120||x===80&&y===80)gray[y*width+x]=0
}
const req=(id,gray)=>({id,image:{width,height,gray},opts:{binaryInk:true}})
const result=engine.runBatch([req('binary',gray),req('gray',new Float32Array(gray).fill(.5))])
assert(!result.get('gray').ok)
const {res}=result.get('binary')
assert.equal(res.stats.scale,1)
const im={width,height,v:Uint8Array.from(gray,x=>255*(1-x))}
const {labels,regions}=mapPaper(im)
const closed=regions.filter(t=>!t.border)
assert.equal(closed.length,2)
assert.equal(res.graph.faces.length,closed.length)
for(const f of res.graph.faces){
	const [y,x]=f.runs[0],id=labels[y*width+x]
	assert.equal(f.area,regions[id].area)
	for(const [row,a,b] of f.runs)for(let i=a;i<=b;i++)assert.equal(labels[row*width+i],id)
}
assert.equal(circuits(res.graph,im).flatMap(t=>t.loops).length,3)
console.log('binary ink OK')
if(process.argv.includes('--large')){
	const {decodeGray}=require('../tools/muscima/png')
	const page=require('../data/muscima-pp/splits.json').waves.v1.pages[0]
	const raw=decodeGray('data/muscima-pp/images/'+page+'.png')
	const width=2*Math.floor(raw.width/2),height=raw.height*2
	const v=Uint8Array.from({length:width*height},(_,k)=>raw.v[Math.floor(k%width/2)+Math.floor(k/width/2)*raw.width])
	const gray=Float32Array.from(v,x=>1-x/255)
	const exact=engine.runBatch([{id:'large',image:{width,height,gray},opts:{binaryInk:true}}]).get('large')
	assert(exact.ok)
	const {stats,graph}=exact.res
	assert.equal(stats.processedWidth,width)
	assert.equal(stats.processedHeight,height)
	assert.equal(circuits(graph,{width,height,v}).length,mapPaper({width,height,v}).regions.filter(r=>!r.border).length)
	console.log('native binary grid',width,height,graph.faces.length)
}
