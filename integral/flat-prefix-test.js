'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {fragments}=require('./flat-order')
const {prior,detect}=require('./beam-stages').select('flat-prefix')
const {branches}=require('./flat-prefix')
const nodes=[{masses:[]},{masses:[0]},{masses:[0]},{masses:[]}]
const arm={a:0,b:1}
assert.deepEqual(branches([arm,{a:2,b:3}],nodes),[])
assert.deepEqual(branches([arm,{a:1,b:2}],nodes),[-1])
assert.deepEqual(branches([arm,{a:1,b:2}],nodes.map(()=>({masses:[]}))),[])
let tested=0,cuts=0,conflicts=0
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
	r.heads.reverse()
	r.symbols.reverse()
	assert.deepEqual(run(),base)
	for(const c of base){
		const reject=()=>assert(!run().some(t=>t.staff===c.staff))
		const clefs=r.symbols.filter(t=>c.peers.includes(t.staff)&&t.kind.startsWith('cheie-'))
		const kinds=clefs.map(t=>t.kind)
		for(const t of clefs)t.kind=c.kind
		reject()
		clefs.forEach((t,i)=>t.kind=kinds[i])
		assert.deepEqual(fragments([{...c,marks:c.members}],c.members.length),[])
		for(const m of c.members){
			const edge=g.edges.find(t=>t.id===m.edges[0])
			const [x,y]=edge.points[0].map(Math.round),k=y*im.width+x,old=im.v[k]
			im.v[k]=0
			reject()
			im.v[k]=old
			cuts++
			r.symbols.push({kind:'revendicare',staff:c.staff,edges:m.edges})
			reject()
			r.symbols.pop()
			conflicts++
			if(!m.stems.length)continue
			r.signals.push({kind:'legătură-externă',stems:[m.stems[0],-1]})
			reject()
			r.signals.pop()
		}
		tested++
	}
	assert.deepEqual(run(),base)
}
assert(tested&&cuts&&conflicts)
console.log({tested,cuts,conflicts})
