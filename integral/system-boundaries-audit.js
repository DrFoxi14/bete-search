'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {index}=require('./cross-index')
const {stages,detect,name}=require('./beam-stages').select('system-boundaries')
const root='data/int-results/'
const read=s=>JSON.parse(fs.readFileSync(root+s+'.json','utf8'))
const report=[],counts=stages.map(()=>({found:0,gt:0,fp:0}))
let cuts=0,withdrawn=0
for(const page of pages){
	const [a,b]=stages.map((s,i)=>{
		const dir=root+'integral-'+s,trace={},e=evalPage(page,dir,trace),c=counts[i]
		c.found+=e.bars.found
		c.gt+=e.bars.gt
		c.fp+=e.bars.fp.length
		return {trace,e,input:read('integral-'+s+'/'+page),rhythm:read('integral-rhythm-'+s+'/'+page)}
	})
	assert.deepEqual(a.rhythm,b.rhythm)
	const {relations:r}=b.input,old=a.input.relations
	const added=r.barlines.slice(old.barlines.length)
	if(!added.length){
		assert.deepEqual(a,b)
		continue
	}
	const {bars,cond,staves}=b.e
	assert.deepEqual(a.trace,b.trace)
	assert.deepEqual(b.e,{...a.e,bars,cond,staves})
	assert.deepEqual(cond,{...a.e.cond,bars:cond.bars})
	assert.deepEqual(staves,{...a.e.staves,signals:staves.signals})
	assert.deepEqual(bars.fp,a.e.bars.fp)
	assert.equal(bars.found,a.e.bars.found+added.length)
	assert.equal(bars.tp,a.e.bars.tp+added.length)
	const recovered=a.e.bars.gtMissed.filter(t=>!bars.gtMissed.some(q=>q.id===t.id))
	assert.equal(recovered.length,added.length)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const ctx=index(a.input),run=()=>detect(ctx,im),base=run()
	assert.deepEqual(base,added.map(b=>b.proof))
	const seen=new Set()
	for(const bar of added){
		const p=bar.proof,l=ctx.raw.get(p.line)
		const hits=recovered.map(t=>{
			const n=byId.get(t.id)
			return {ref:t.id,hits:l.points.filter(([x,y])=>maskAt(n,Math.round(x),Math.round(y))).length}
		}).filter(t=>t.hits)
		assert.equal(hits.length,1)
		assert(!seen.has(hits[0].ref))
		seen.add(hits[0].ref)
		const signal=r.staffSignals.find(s=>s.barline===bar.id&&s.kind==='limită-candidată')
		assert(bar.hypothesis&&signal.hypothesis)
		assert.deepEqual(signal.competingBeams,old.beams.filter(t=>t.lineIds.includes(p.line)).map(t=>t.id))
		assert.deepEqual(signal.competingStems,old.stems.filter(t=>t.lineIds.includes(p.line)).map(t=>t.id))
		const ids=new Set([...p.shafts,...old.beams.filter(t=>p.claims.includes(t.id)).flatMap(t=>t.stems)])
		for(const h of r.heads.filter(h=>h.stems?.some(i=>ids.has(i))))assert(h.duration==null)
		for(const h of signal.previous){
			assert(h.stems.some(i=>ids.has(i))&&h.duration!=null)
			assert.deepEqual(r.heads.find(q=>q.id===h.id),{...h,hypothesis:true,duration:null})
		}
		assert(!b.rhythm.groups.some(t=>t.events.length&&t.members.some(i=>ids.has(i))))
		report.push({page,suspended:signal.previous.map(h=>h.id),...hits[0],total:l.points.length,mode:p.mode,missing:p.missing,alternatives:p.alternatives,marks:p.marks.length,claims:p.claims,shafts:p.shafts})
		const reject=()=>assert(!run().some(t=>t.line===p.line))
		const cut=points=>{
			const [x,y]=points[Math.floor(points.length/2)].map(Math.round)
			const k=x+y*im.width,value=im.v[k]
			assert(value)
			im.v[k]=0
			reject()
			im.v[k]=value
			cuts++
		}
		if(p.mode!=='raster')for(const i of p.edges)cut(ctx.g.edges.find(e=>e.id===i).points)
		else{
			cut(l.points)
			for(const t of p.extensions)cut(ctx.g.edges.find(e=>e.id===t.edge).points)
		}
		if(p.mode==='row-branches'||p.mode==='interior-rows'){
			assert.equal(bar.multi,false)
			for(const stemId of p.shafts){
				const s=old.stems.find(t=>t.id===stemId)
				assert.deepEqual(s.beams,[])
				assert(!old.beams.some(t=>t.stems.includes(stemId)))
				assert(!old.links.beamStem.some(t=>t.stemId===stemId))
				old.links.beamStem.push({stemId,beamId:-1})
				reject()
				old.links.beamStem.pop()
			}
			assert.equal(bar.staves.length,1)
			const staff=old.staves.find(s=>s.id===bar.staves[0])
			const names=staff.rows.map((_,j)=>staff.id+'/'+j)
			if(p.mode==='interior-rows'){
				assert(p.missing.length)
				assert(p.missing.every(t=>t===names[0]||t===names.at(-1)))
				for(const m of p.marks.filter(m=>names.slice(1,-1).includes(m.row)))assert(!p.tips.includes(m.site))
				assert.deepEqual(p.marks.map(m=>m.row),names.filter(t=>!p.missing.includes(t)))
				assert.deepEqual(p.alternatives,old.unexplained.filter(u=>u.kind==='trăsătură'&&u.edges?.some(i=>p.edges.includes(i)))
					.map(t=>({id:t.id,reading:t.class||null})))
				const [e]=p.edges
				old.symbols.push({edges:[e]})
				reject()
				old.symbols.pop()
				const fork=p.marks.find(m=>m.branches.length===2)
				if(fork){
					const branch=ctx.g.edges.find(q=>q.id===fork.branches[0])
					ctx.g.edges.push({...branch,id:-1})
					assert(!detect(index(a.input),im).some(q=>q.line===p.line))
					ctx.g.edges.pop()
				}
			}else assert.deepEqual(p.marks.map(m=>m.row),names)
			assert.equal(new Set(p.marks.map(m=>m.site)).size,p.marks.length)
			for(const m of p.marks){
				const branches=m.branches.map(i=>ctx.g.edges.find(e=>e.id===i))
				assert(branches.length)
				const saved=branches.map(e=>e.lineIds)
				for(const e of branches){
					assert(!p.edges.includes(e.id)&&[e.a,e.b].includes(m.site))
					assert(e.lineIds.some(i=>ctx.rows.get(i)===m.row))
					e.lineIds=e.lineIds.filter(i=>ctx.rows.get(i)!==m.row)
				}
				assert(!detect(index(a.input),im).some(q=>q.line===p.line))
				for(const [i,e] of branches.entries())e.lineIds=saved[i]
				withdrawn++
			}
			old.symbols.push({edges:p.edges})
			reject()
			old.symbols.pop()
		}
		old.symbols.push({lineIds:[p.line]})
		reject()
		old.symbols.pop()
	}
	for(const t of r.staffSignals.slice(old.staffSignals.length).reverse())for(const h of t.previous){
		r.heads[r.heads.findIndex(q=>q.id===h.id)]=h
	}
	r.barlines.splice(old.barlines.length)
	assert.equal(r.staffSignals.length,old.staffSignals.length+added.length)
	r.staffSignals.splice(old.staffSignals.length)
	assert.deepEqual(a.input,b.input)
	for(const e of ctx.g.edges){
		const v=e.a
		e.a=e.b
		e.b=v
		e.points.reverse()
	}
	ctx.g.edges.reverse()
	assert.deepEqual(detect(index(a.input),im),base)
}
const [prior,next]=stages.map(s=>read('rhythm-census-'+s))
for(const k of ['sum','report','reference'])assert.deepEqual(next[k],prior[k])
assert(report.length&&cuts)
const result={counts,report,cuts,withdrawn}
fs.writeFileSync(root+name+'.json',JSON.stringify(result,null,'\t'))
console.log(result)
