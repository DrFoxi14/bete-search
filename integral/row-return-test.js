'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {returns,detached}=require('./row-return')
let tested=0
for(const page of pages){
	const ctx=index(require('../data/int-results/integral-pocket/'+page+'.json'))
	const {g}=ctx,im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=returns(ctx,im),alternatives=base.map(c=>detached(ctx,c,im))
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	assert.deepEqual(returns(ctx,im),base)
	for(const c of base){
		const alt=detached(ctx,c,im)
		assert.deepEqual(alt,alternatives[base.indexOf(c)])
		if(alt){
			for(const id of [...alt.arms,alt.link]){
				const [x,y]=g.edges.find(e=>e.id===id).points[0]
				const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
				im.v[k]=0
				assert(!detached(ctx,c,im))
				im.v[k]=saved
			}
			ctx.used.add(alt.line)
			assert(!detached(ctx,c,im))
			ctx.used.delete(alt.line)
			ctx.r.links.accidentalHead.push({head:alt.head})
			assert(!detached(ctx,c,im))
			ctx.r.links.accidentalHead.pop()
		}
		const reject=()=>assert(!returns(ctx,im).some(t=>t.peer===c.peer))
		for(const id of [...c.route,...c.bridge,...c.returnPath,...c.side]){
			const [x,y]=g.edges.find(e=>e.id===id).points[0]
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			im.v[k]=0
			reject()
			im.v[k]=saved
		}
		for(const i of [c.line,c.beam,c.hook]){
			ctx.used.add(i)
			reject()
			ctx.used.delete(i)
		}
		const lane=ctx.rows.get(c.lane)
		ctx.rows.delete(c.lane)
		reject()
		ctx.rows.set(c.lane,lane)
		const hook=ctx.edges.get(c.hook)
		hook.push(g.edges.find(e=>e.id===c.returnPath.at(-1)))
		reject()
		hook.pop()
		assert.deepEqual(returns(ctx,im),base)
		tested++
	}
}
assert(tested>0)
console.log('Verified returns along staff rows',tested)
