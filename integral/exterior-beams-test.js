'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('exterior-beams')
let groups=0,primary=0,secondary=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	g.edges.reverse()
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	r.stems.reverse()
	r.beams.reverse()
	assert.deepEqual(run(),base)
	function interrupt(id,test){
		const e=g.edges.find(t=>t.id===id)
		const [x,y]=e.points[Math.floor(e.points.length/2)].map(Math.round)
		const k=x+y*im.width,v=im.v[k]
		assert(v)
		im.v[k]=0
		test()
		im.v[k]=v
	}
	for(const c of base){
		groups++
		const current=()=>run().find(q=>q.members.join()===c.members.join())
		for(const id of [...c.route,...c.shafts.flatMap(s=>s.edges)]){
			interrupt(id,()=>assert(!current()))
			primary++
		}
		for(const h of c.hooks){
			for(const id of [...h.edges,...h.rowEdges]){
				interrupt(id,()=>assert(!current()?.hooks.some(q=>q.stem===h.stem)))
				secondary++
			}
			r.symbols.push({edges:h.edges})
			assert.deepEqual(current(),{...c,hooks:c.hooks.filter(q=>q!==h)})
			r.symbols.pop()
		}
		r.symbols.push({edges:c.route})
		assert(!current())
		r.symbols.pop()
	}
	assert.deepEqual(run(),base)
}
assert(groups&&primary&&secondary)
console.log({groups,primary,secondary})
