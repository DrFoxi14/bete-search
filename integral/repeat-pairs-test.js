'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('repeat-pairs')
const {exclusive}=require('./repeat-boundary')
for(const reverse of [true,false]){
	const records=[0,1].map(i=>({pairs:[{marks:[{kind:'masă',id:i}]}],
		boundary:{outer:0,incomplete:[{mass:2},{mass:i?0:3}]}}))
	if(reverse)records.reverse()
	exclusive(records)
	assert(records.every(t=>t.boundary.outer===null))
	assert.deepEqual(records.flatMap(t=>t.boundary.incomplete),[{mass:3}])
}
let tested=0,cuts=0,joined=0,outer=0,unpaired=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	r.barlines.reverse()
	r.heads.reverse()
	g.edges.reverse()
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	assert.deepEqual(run(),base)
	for(const t of base){
		const present=()=>run().find(q=>q.bars.join()===t.bars.join()&&q.side===t.side)
		if(t.boundary.outer!=null){
			outer++
			const line=input.res.lines.find(q=>q.id===t.boundary.outer)
			const [x,y]=line.points[0].map(Math.round),k=y*im.width+x,v=im.v[k]
			assert(v)
			im.v[k]=0
			assert.equal(present().boundary.outer,null)
			im.v[k]=v
			r.symbols.push({lineIds:[line.id]})
			assert.equal(present().boundary.outer,null)
			r.symbols.pop()
			const id=Math.max(...input.res.lines.map(l=>l.id))+1
			input.res.lines.push({...line,id})
			const touched=g.edges.filter(e=>e.lineIds.includes(line.id))
			for(const e of touched)e.lineIds.push(id)
			assert.equal(present().boundary.outer,null)
			for(const e of touched)e.lineIds.pop()
			input.res.lines.pop()
		}
		for(const m of t.boundary.incomplete){
			unpaired++
			const reject=()=>assert(!present().boundary.incomplete.some(q=>q.staff===m.staff))
			const [y,x]=g.masses[m.mass].runs[0],k=y*im.width+x,v=im.v[k]
			assert(v)
			im.v[k]=0
			reject()
			im.v[k]=v
			r.symbols.push({masses:[m.mass]})
			reject()
			r.symbols.pop()
			for(const id of t.bars){
				const line=input.res.lines.find(l=>l.id===r.barlines.find(b=>b.id===id).lineId)
				const {d,n}=r.frame,rows=r.staves.find(s=>s.id===m.staff).rows
				const [x,y]=line.points.find(([x,y])=>rows.filter(l=>x*n[0]+y*n[1]>l.a+l.b*(x*d[0]+y*d[1])).length===m.space).map(Math.round)
				const k=y*im.width+x,v=im.v[k]
				assert(v)
				im.v[k]=0
				reject()
				im.v[k]=v
			}
		}
		for(const j of t.joined){
			joined++
			for(const id of j.tips){
				const [x,y]=g.nodes[id].pixels[0],k=y*im.width+x,v=im.v[k]
				assert(v)
				im.v[k]=0
				assert(!present().joined.some(q=>q.staff===j.staff))
				im.v[k]=v
			}
		}
		if(t.shared){
			const bar=r.barlines.find(q=>q.id===t.bars[0])
			const line=input.res.lines.find(q=>q.id===bar.lineId)
			const [x,y]=line.points[0].map(Math.round),k=y*im.width+x,v=im.v[k]
			assert(v)
			im.v[k]=0
			assert(!present())
			im.v[k]=v
		}
		for(const id of t.bars){
			const b=r.barlines.find(q=>q.id===id),old=b.staves
			b.staves=[]
			assert(!present())
			b.staves=old
			if(t.pairs.some(q=>q.extended)){
				const line=input.res.lines.find(q=>q.id===b.lineId)
				const [x,y]=line.points.at(-1).map(Math.round),k=y*im.width+x,v=im.v[k]
				assert(v)
				im.v[k]=0
				const reduced=present()
				assert(reduced&&!reduced.pairs.some(q=>q.extended))
				assert.deepEqual(reduced.pairs,t.pairs.filter(q=>!q.extended))
				im.v[k]=v
			}
		}
		for(const p of t.pairs)for(const id of p.attached){
			const mass=g.masses[id],node=g.nodes[mass.nodes[0]]
			for(const edge of g.edges.filter(e=>e.a===node.id||e.b===node.id)){
				const old=edge.lineIds
				edge.lineIds=[]
				assert(!present()?.pairs.some(q=>q.staff===p.staff))
				edge.lineIds=old
			}
		}
		for(const p of t.pairs)for(const id of p.outside){
			const old=r.signals
			r.signals=old.filter(s=>!s.items?.some(m=>m.kind==='masă'&&m.id===id))
			assert(!present()?.pairs.some(q=>q.staff===p.staff))
			r.signals=old
		}
		for(const p of t.pairs)for(const m of p.marks){
			const reject=()=>assert(!present()?.pairs.some(q=>q.staff===p.staff))
			const [y,x]=m.kind==='masă'?g.masses[m.id].runs[0]:g.nodes[g.edges.find(e=>e.id===m.edge).a].pixels[0].slice().reverse()
			const k=y*im.width+x,v=im.v[k]
			assert(v)
			im.v[k]=0
			reject()
			im.v[k]=v
			r.symbols.push(m.kind==='masă'?{masses:[m.id]}:{edges:[m.edge]})
			reject()
			r.symbols.pop()
			cuts++
		}
		tested++
	}
	assert.deepEqual(run(),base)
}
assert(tested&&cuts)
console.log({tested,cuts,joined,outer,unpaired})
