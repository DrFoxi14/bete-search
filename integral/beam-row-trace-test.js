'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('beam-row-trace')
let cuts=0,proposals=0,loops=0
for(const page of pages){
	const input=JSON.parse(fs.readFileSync('data/int-results/integral-'+prior+'/'+page+'.json','utf8'))
	const ctx=index(input),{g,r}=ctx,im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(ctx,im),base=run()
	if(!base.length)continue
	for(const p of base){
		proposals++
		const reject=()=>assert(!run().some(t=>t.beam===p.beam))
		const cut=(id,check)=>{
			const e=g.edges.find(t=>t.id===id)
			const [x,y]=e.points[Math.floor(e.points.length/2)].map(Math.round)
			const k=y*im.width+x,old=im.v[k]
			assert(old)
			im.v[k]=0
			check()
			im.v[k]=old
			cuts++
		}
		for(const id of [...p.edges,...p.arms.flatMap(a=>a.edges)])cut(id,reject)
		for(const a of p.arms){
			const s=r.stems.find(s=>s.id===a.stem),prev=s.freePoint
			s.freePoint=[g.nodes[a.joint].x,g.nodes[a.joint].y]
			reject()
			s.freePoint=prev
		}
		const row=ctx.rows.get(p.line)
		ctx.rows.delete(p.line)
		reject()
		ctx.rows.set(p.line,row)
		for(const t of p.loops){
			loops++
			const keep=()=>assert(!run().some(q=>q.loops.some(l=>l.stem===t.stem)))
			for(const id of [t.ring,t.leg])cut(id,keep)
			r.symbols.push({head:t.head})
			keep()
			r.symbols.pop()
			const h=r.heads.find(h=>h.id===t.head)
			h.hollow=false
			keep()
			h.hollow=true
		}
		assert.deepEqual(run(),base)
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
assert(cuts&&proposals&&loops)
console.log({cuts,proposals,loops})
