'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {grids,assignments}=require('./grid-cycle')
assert.deepEqual(assignments([[1],[1],[2,3],[3,4]]),[])
assert.deepEqual(assignments([[1],[1,2],[3,4],[4]]),[[1,2,3,4]])
assert.equal(assignments([[1,2],[1,2],[3],[4]]).length,2)
const kinds=new Set()
let cuts=0
for(const page of pages){
	const input=JSON.parse(require('fs').readFileSync('data/int-results/integral-beam-junction/'+page+'.json','utf8'))
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>grids(index(input),im),base=run()
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
		e.lineIds.reverse()
	}
	g.edges.reverse()
	for(const l of input.res.lines)l.points.reverse()
	for(const m of g.masses)m.nodes.reverse()
	assert.deepEqual(run(),base)
	for(const c of base.filter(t=>t.stems[0]===t.owners[0])){
		kinds.add(c.owners.length)
		const reject=()=>assert(!run().some(t=>t.owners.some(i=>c.owners.includes(i))))
		for(const id of [...c.proof.rim,...c.proof.shared,...c.proof.branches.flat()]){
			const pts=g.edges.find(e=>e.id===id).points
			const [x,y]=pts[Math.floor(pts.length/2)]
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			r.symbols.push({kind:'occupied',edges:[id]})
			reject()
			r.symbols.pop()
			cuts++
		}
		for(const id of c.owners){
			const s=r.stems.find(s=>s.id===id)
			r.links.accidentalHead.push({head:s.heads[0]})
			reject()
			r.links.accidentalHead.pop()
			r.beamGroups.push([id])
			reject()
			r.beamGroups.pop()
		}
		assert.deepEqual(run(),base)
	}
}
assert.deepEqual(kinds,new Set([1,2]))
console.log({cuts})
