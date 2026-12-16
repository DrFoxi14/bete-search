'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {component}=require('./node-ink')
const {prior,detect}=require('./beam-stages').select('node-dots')
const n={id:0,degree:0,pixels:[[0,0]],masses:[]}
const graph={nodes:[n],edges:[],masses:[]}
const image={width:3,height:3,v:new Uint8Array(9).fill(1)}
assert.equal(component(graph,n,image).area,9)
image.v[4]=0
assert(!component(graph,n,image))
image.v[1]=0
assert.equal(component(graph,n,image).area,7)
graph.nodes.push({pixels:[[2,1]]})
assert(!component(graph,n,image))
let count=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	r.heads.reverse()
	r.stems.reverse()
	r.signals.reverse()
	assert.deepEqual(run(),base)
	for(const t of base){
		const reject=()=>assert(!run().some(x=>x.stem===t.stem))
		if(t.sourceNode!=null){
			const node=g.nodes[t.sourceNode]
			const [x,y]=node.pixels[0],k=y*im.width+x,v=im.v[k]
			assert(v)
			im.v[k]=0
			reject()
			im.v[k]=v
			node.degree++
			reject()
			node.degree--
		}else{
			r.symbols.push({masses:[t.mass]})
			reject()
			r.symbols.pop()
		}
		r.barlines.push({U:t.left,staves:[t.staff]})
		reject()
		r.barlines.pop()
		count++
	}
	assert.deepEqual(run(),base)
}
assert(count)
console.log({count})
