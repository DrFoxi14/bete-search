'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {bridges}=require('./pocket-contact')
let tested=0
for(const page of pages){
	const ctx=index(require('../data/int-results/integral-key/'+page+'.json'))
	const {g,r}=ctx,im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=bridges(ctx,im)
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	assert.deepEqual(bridges(ctx,im),base)
	for(const c of base){
		const reject=()=>assert(!bridges(ctx,im).some(t=>t.stem===c.stem))
		for(const id of [...c.route,c.end,...c.arms,...c.bars.flatMap(b=>b.interior)]){
			const [x,y]=g.edges.find(e=>e.id===id).points[0]
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			im.v[k]=0
			reject()
			im.v[k]=saved
		}
		const open=r.signals.find(a=>a.kind==='punte-deschisă'&&a.near.includes(c.stem))
		open.near.push(-1)
		reject()
		open.near.pop()
		const t=r.stems.find(s=>s.id===c.peer),p=t.freePoint
		delete t.freePoint
		reject()
		t.freePoint=p
		const line=c.bars.find(b=>b.interior.length).line
		ctx.used.add(line)
		reject()
		ctx.used.delete(line)
		r.links.accidentalHead.push({head:c.head})
		reject()
		r.links.accidentalHead.pop()
		assert.deepEqual(bridges(ctx,im),base)
		tested++
	}
}
assert(tested>0)
console.log('Verified pocket reversals',tested)
