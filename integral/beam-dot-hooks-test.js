'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('beam-dot-hooks')
let tested=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
		e.lineIds.reverse()
	}
	g.edges.reverse()
	for(const line of input.res.lines)line.points.reverse()
	r.stems.reverse()
	assert.deepEqual(run(),base)
	for(const c of base){
		const reject=()=>assert(!run().some(t=>t.line===c.line))
		function cut(x,y){
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
		}
		const edge=g.edges.find(t=>t.id===c.edge)
		cut(...edge.points[Math.floor(edge.points.length/2)])
		const [y,x]=g.masses[c.dot].runs[0]
		cut(x,y)
		for(const symbol of [{edges:[c.edge]},{masses:[c.dot]}]){
			r.symbols.push(symbol)
			reject()
			r.symbols.pop()
		}
		const leaf=g.nodes[c.leaf]
		leaf.masses.push(c.dot)
		reject()
		leaf.masses.pop()
		r.signals.push({kind:'punct-ambiguu',heads:[],items:[{kind:'masă',id:c.dot}]})
		reject()
		r.signals.pop()
		if(c.contact==='mass'){
			const m=g.masses[g.nodes[c.root].masses[0]],prior=m.nodes
			m.nodes=prior.filter(i=>i!==c.root)
			reject()
			m.nodes=prior
		}
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested)
console.log({tested,cuts})
