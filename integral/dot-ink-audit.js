'use strict'
// Reference-only inventory. IDs are local to the primitive kind.
// Any mask intersection is reported as evidence, never as a verified reading.
const assert=require('assert/strict')
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse}=require('../tools/muscima/mung')
const {name}=require('./beam-stages').select('ledger-tips')
const root='data/int-results/',report=[]
const counts={signals:0,withStroke:0,withIdCollision:0,noDotMask:0,strokeAndDot:0}
for(const page of pages){
	const {relations:r,res:{graph:g}}=JSON.parse(fs.readFileSync(root+'integral-'+name+'/'+page+'.json'))
	const {nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const edges=new Map(g.edges.map(e=>[e.id,e]))
	const strokes=new Map(r.unexplained.filter(u=>u.kind==='trăsătură').map(u=>[u.id,u]))
	const masses=new Map(g.masses.map(m=>[m.id,m]))
	const refs=nodes.filter(n=>!n.cls.startsWith('staff'))
	for(const [i,t] of r.signals.entries()){
		if(t.kind!=='punct-ambiguu')continue
		const items=t.items.map(({kind,id})=>{
			let pixels
			if(kind==='masă'){
				pixels=masses.get(id).runs.flatMap(([y,l,z])=>Array.from({length:z-l+1},(_,j)=>[l+j,y]))
			}else{
				assert.equal(kind,'trăsătură')
				pixels=strokes.get(id).edges.flatMap(j=>edges.get(j).points.map(p=>p.map(Math.round)))
			}
			assert(pixels.length)
			const hits=[]
			for(const n of refs){
				const count=pixels.filter(([x,y])=>n.left<=x&&x<n.left+n.w&&n.top<=y&&y<n.top+n.h&&n.mask[x-n.left+(y-n.top)*n.w]).length
				if(count)hits.push({id:n.id,cls:n.cls,count})
			}
			return {kind,id,samples:pixels.length,collision:kind==='trăsătură'&&masses.has(id),hits}
		})
		const dot=items.some(a=>a.hits.some(n=>n.cls==='augmentationDot'))
		const stroke=items.some(a=>a.kind==='trăsătură')
		counts.signals++
		if(stroke)counts.withStroke++
		if(items.some(a=>a.collision))counts.withIdCollision++
		if(!dot)counts.noDotMask++
		if(stroke&&dot)counts.strokeAndDot++
		report.push({page,index:i,heads:t.heads,items})
	}
}
fs.writeFileSync(root+'dot-ink-'+name+'.json',JSON.stringify({counts,report},null,2))
console.log(name,counts)
