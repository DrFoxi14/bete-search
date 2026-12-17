'use strict'
// Falsification only. Closed staff cells do not imply a double separator.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const root='data/int-results/',src=root+'integral-pen-row-contact'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
const stats={intervals:0,closed:0,shared:0,distinct:0,whole:0}
for(const page of pages){
	const input=read(src+'/'+page),r=input.relations,g=input.res.graph
	const base=root+'score-pen-row-contact/'+page,review=read(base+'.review')
	const model=review.separated?.model||read(base+'.systemBars').model
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const {at,edges}=primitives(input.res)
	const hit=(e,line)=>edges.get(e.id).some(id=>line.lineIds.includes(id))
	const touches=(v,b)=>at.get(v).some(e=>hit(e,b))
	for(const s of [...model.sides,...model.blocked]){
		stats.intervals++
		const st=r.staves.find(t=>t.id===s.staff),bars=s.bars.map(id=>r.barlines.find(t=>t.id===id))
		const rows=st.rows.map(row=>g.edges.filter(e=>hit(e,row)&&
			((touches(e.a,bars[0])&&touches(e.b,bars[1]))||(touches(e.b,bars[0])&&touches(e.a,bars[1])))))
		if(!rows.every(t=>t.length===1))continue
		const sides=bars.map(b=>rows.map(([e])=>touches(e.a,b)?e.a:e.b))
		if(new Set(sides.flat()).size!==2*rows.length)continue
		const links=sides.map((ns,i)=>ns.slice(1).map((w,j)=>at.get(w).filter(e=>hit(e,bars[i])&&e.a+e.b-w===ns[j])))
		if(!links.flat().every(t=>t.length===1)||!supported([...rows.flat(),...links.flat(2)],g.nodes,im))continue
		stats.closed++
		const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		const staff=evalPage(page,src).clefTruth.find(t=>t.staff===s.staff&&t.strict)?.gt
		assert.notEqual(staff,undefined)
		const sep=bars.map(b=>{
			const dx=b.x2-b.x1,dy=b.y2-b.y1,count=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy)))
			const hits=gt.nodes.filter(n=>n.cls==='measureSeparator'&&n.out.includes(staff)&&n.out.some(id=>{
				const t=gt.byId.get(id)
				if(!/^barline/.test(t.cls))return false
				for(let k=0;k<=count;k++)if(maskAt(t,Math.round(b.x1+dx*k/count),Math.round(b.y1+dy*k/count)))return true
				return false
			}))
			assert.equal(hits.length,1)
			return hits[0]
		})
		if(sep[0]===sep[1])stats.shared++
		else{
			stats.distinct++
			const U=n=>(n.left+n.w/2)*r.frame.d[0]+(n.top+n.h/2)*r.frame.d[1]
			const whole=gt.nodes.filter(n=>n.cls==='noteheadWhole'&&n.out.includes(staff)&&U(sep[0])<U(n)&&U(n)<U(sep[1]))
			stats.whole+=whole.length
			console.log(page,s.staff,s.bars,whole.map(n=>n.id))
		}
	}
}
console.log(stats)
assert.deepEqual(stats,{intervals:403,closed:4,shared:3,distinct:1,whole:1})
