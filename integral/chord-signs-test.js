'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('chord-signs')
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
		const reject=()=>assert(!run().some(t=>t.stem===c.stem))
		r.signals.push({kind:'portativ-ambiguu',stems:c.prior})
		reject()
		r.signals.pop()
		const predecessor=r.stems.find(t=>t.id===c.prior[0])
		const staff=predecessor.staff
		predecessor.staff=-1
		reject()
		predecessor.staff=staff
		for(const link of c.links){
			const saved=new Map()
			for(const contact of link.contacts){
				const pts=g.edges.find(t=>t.id===contact.edge).points
				const [x,y]=pts[Math.floor(pts.length/2)].map(Math.round)
				const k=y*im.width+x
				assert(im.v[k])
				saved.set(k,im.v[k])
				im.v[k]=0
				cuts++
				if(saved.size<link.contacts.length){
					const alternate=run().find(t=>t.stem===c.stem)
					assert.deepEqual(alternate.links.map(t=>[t.symbol,t.head]),c.links.map(t=>[t.symbol,t.head]))
				}
			}
			reject()
			for(const [k,v] of saved)im.v[k]=v
			r.keyFragments.push({members:[{symbol:link.symbol}]})
			reject()
			r.keyFragments.pop()
			r.links.accidentalHead.push({symbol:link.symbol,head:-1})
			reject()
			r.links.accidentalHead.pop()
			const h=r.heads.find(t=>t.id===link.head)
			r.barlines.push({U:h.x*r.frame.d[0]+h.y*r.frame.d[1],staves:[h.staff]})
			reject()
			r.barlines.pop()
			const mark=r.symbols.find(t=>t.id===link.symbol)
			r.symbols.push({...mark,id:-1})
			reject()
			r.symbols.pop()
		}
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested)
console.log({tested,cuts})
