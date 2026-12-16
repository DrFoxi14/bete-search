'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('row-crossing-bars')
const {merge}=require('./row-crossing-bars')
let cuts=0,proposals=0
for(const page of pages){
	const input=JSON.parse(fs.readFileSync('data/int-results/integral-'+prior+'/'+page+'.json','utf8'))
	const ctx=index(input),{g,r}=ctx,im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(ctx,im),base=run()
	if(!base.length)continue
	for(const p of base){
		proposals++
		const reject=()=>assert(!run().some(t=>t.stem===p.stem))
		const ids=[...p.edges,...p.fork,...p.marks.flatMap(m=>m.arms),...p.split?.contacts||[],...p.split?.other||[]]
		for(const id of ids){
			const e=g.edges.find(t=>t.id===id)
			const [x,y]=e.points[Math.floor(e.points.length/2)].map(Math.round)
			const k=y*im.width+x,old=im.v[k]
			assert(old)
			im.v[k]=0
			reject()
			im.v[k]=old
			cuts++
		}
		r.symbols.push({lineIds:[p.line]})
		reject()
		r.symbols.pop()
		const s=r.stems.find(t=>t.id===p.stem),prev=s.headPoint
		s.headPoint=s.freePoint
		reject()
		s.headPoint=prev
		assert.deepEqual(run(),base)
		const copy={...ctx,r:structuredClone(r)}
		const dot={kind:'punct-ambiguu',stems:[],heads:[-1],items:[{kind:'masă',id:-1}]}
		copy.r.signals.push(structuredClone(dot))
		merge(copy,p)
		assert(copy.r.signals.some(t=>require('node:util').isDeepStrictEqual(t,dot)))
	}
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	r.stems.reverse()
	assert.deepEqual(detect(index(input),im),base)
}
assert(cuts&&proposals)
console.log({cuts,proposals})
