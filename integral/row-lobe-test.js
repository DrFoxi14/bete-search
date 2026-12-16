'use strict'
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('row-lobe')
let cuts=0,proposals=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const ctx=index(input),run=()=>detect(ctx,im),base=run()
	for(const p of base){
		proposals++
		const reject=()=>assert(!run().some(t=>t.mass===p.mass))
		for(const id of p.edges){
			const pts=g.edges.find(e=>e.id===id).points
			const [x,y]=pts[Math.floor(pts.length/2)]
			const k=Math.round(y)*im.width+Math.round(x),value=im.v[k]
			assert(value)
			im.v[k]=0
			reject()
			im.v[k]=value
			cuts++
		}
		const m=g.masses[p.mass],l=m.lobes[p.lobe],right=g.nodes[p.ports[1]]
		const k=l.y*im.width+l.x,old=im.v[k]
		assert(old)
		im.v[k]=0
		reject()
		im.v[k]=old
		cuts++
		const rows=ctx.rows
		ctx.rows=new Map()
		reject()
		ctx.rows=rows
		const saddles=m.saddles
		m.saddles=saddles.filter(t=>t.a!==p.lobe&&t.b!==p.lobe)
		reject()
		m.saddles=saddles
		const ray=require('./anchor-cycle').sampled({points:[[right.x,right.y],[l.x,l.y]]}).points
		const keys=ray.map(([x,y])=>Math.round(y)*im.width+Math.round(x)).filter(i=>!im.v[i])
		assert(keys.length)
		for(const i of keys)im.v[i]=255
		reject()
		for(const i of keys)im.v[i]=0
		const sign=Math.sign((l.x-right.x)*r.frame.n[0]+(l.y-right.y)*r.frame.n[1])
		const outer=m.runs.flatMap(([y,a,b])=>Array.from({length:b-a+1},(_,i)=>[a+i,y]))
			.filter(([x,y])=>sign*((x-l.x)*r.frame.n[0]+(y-l.y)*r.frame.n[1])>0)
		const empty=[]
		for(const [x,y] of outer)for(const [u,v] of outer){
			const pts=require('./anchor-cycle').sampled({points:[[x,y],[u,v]]}).points
			for(const [a,b] of pts){
				const i=Math.round(b)*im.width+Math.round(a)
				if(!im.v[i]){empty.push(i);im.v[i]=255}
			}
		}
		assert(empty.length)
		reject()
		for(const i of empty)im.v[i]=0
		r.symbols.push({masses:[p.mass]})
		reject()
		r.symbols.pop()
		r.signals.push({kind:'punct-ambiguu',heads:[p.head]})
		reject()
		r.signals.pop()
		assert.deepEqual(run(),base)
	}
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	r.unexplained.reverse()
	assert.deepEqual(detect(index(input),im),base)
}
assert(cuts&&proposals)
console.log({cuts,proposals})
