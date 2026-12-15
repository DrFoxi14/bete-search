'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {index}=require('./cross-index')
const {decodeGray}=require('../tools/muscima/png')
const {forks}=require('./ownership-fork')
let n=0
for(const page of pages){
	const input=require('../data/int-results/integral-ownership/'+page+'.json')
	const {g,r}=index(input)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>forks(index(input),im),base=run()
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	assert.deepEqual(run(),base)
	for(const c of base){
		n++
		const reject=()=>assert(!run().some(t=>t.head===c.head))
		const {proof}=c
		const [y,x]=g.masses[proof.mass].runs[0],k=y*im.width+x,v=im.v[k]
		im.v[k]=0
		reject()
		im.v[k]=v
		const s=r.stems.find(t=>t.id===c.stems[0])
		s.heads.push(-1)
		reject()
		s.heads.pop()
		s.beams.push(-1)
		reject()
		s.beams.pop()
		const link=proof.paths.map(ids=>g.edges.find(e=>e.id===ids[0]).a)
		g.edges.push({id:-1,a:link[0],b:link[1],lineIds:[proof.line],points:[]})
		reject()
		g.edges.pop()
		const leaf=g.edges.find(e=>e.id===proof.branch)
		const node=g.nodes[leaf.a===proof.root?leaf.b:leaf.a]
		node.degree++
		reject()
		node.degree--
		assert.deepEqual(run(),base)
	}
}
assert(n)
console.log('fork OK',n)
