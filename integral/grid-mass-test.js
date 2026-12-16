'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('grid-mass')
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
		const reject=()=>assert(!run().some(t=>t.head===c.head))
		function cut(x,y){
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
		}
		for(const id of c.proof.edges){
			const e=g.edges.find(t=>t.id===id)
			cut(...e.points[Math.floor(e.points.length/2)])
			r.symbols.push({edges:[id]})
			reject()
			r.symbols.pop()
		}
		const [y,x]=g.masses[c.proof.mass].runs[0]
		cut(x,y)
		r.symbols.push({masses:[c.proof.mass]})
		reject()
		r.symbols.pop()
		const v=c.proof.staffEdge!=null?g.edges.find(e=>e.id===c.proof.staffEdge).a:c.proof.corners[0]
		const through=g.nodes[v].through
		g.nodes[v].through=[]
		reject()
		g.nodes[v].through=through
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested)
console.log({tested,cuts})
const {attach}=require('./grid-mass')
let checked=0
for(const page of pages){
	const input=require('../data/int-results/integral-grid-mass/'+page+'.json')
	const {relations:r}=input
	const signals=r.signals.filter(t=>t.proof?.proof?.corners&&t.symbol!=null)
	const marks=r.symbols.filter(t=>signals.some(q=>q.symbol===t.id))
	if(!marks.length)continue
	const ctx=index(input)
	const expected=r.links.accidentalHead.filter(t=>marks.some(z=>z.id===t.symbol))
	r.links.accidentalHead=r.links.accidentalHead.filter(t=>!expected.includes(t))
	const run=()=>attach(ctx,marks)
	assert.deepEqual(run(),expected)
	for(const t of expected){
		const h=r.heads.find(q=>q.id===t.head)
		const reject=()=>assert(!run().some(l=>l.symbol===t.symbol))
		r.heads.push({...h,id:1+Math.max(...r.heads.map(q=>q.id))})
		reject()
		r.heads.pop()
		r.barlines.push({U:h.x*r.frame.d[0]+h.y*r.frame.d[1],staves:[t.staff]})
		reject()
		r.barlines.pop()
		r.links.accidentalHead.push(t)
		reject()
		r.links.accidentalHead.pop()
		assert.deepEqual(run(),expected)
		checked++
	}
}
assert(checked)
console.log({checked})
