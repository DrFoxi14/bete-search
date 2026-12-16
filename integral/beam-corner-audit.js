'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {index}=require('./cross-index')
const {beamAudit}=require('./group-audit')
const {stages,name,detect}=require('./beam-stages').select('beam-corner')
const root='data/int-results/'
const read=s=>JSON.parse(fs.readFileSync(root+s+'.json','utf8'))
const report=[],counts=stages.map(()=>({}))
let cuts=0
for(const page of pages){
	const [a,b]=stages.map((s,i)=>{
		const dir=root+'integral-'+s,trace={},e=evalPage(page,dir,trace),c=counts[i]
		const {beams:v,stemBeam:l}=e
		for(const [k,n] of Object.entries({beams:v.found,fp:v.fp.length,links:l.recalled,wrong:l.wrong,unverified:l.unverifiable,
			exact:l.beamCount.exact,badCount:l.beamCount.wrong}))c[k]=(c[k]||0)+n
		return {trace,e,input:read('integral-'+s+'/'+page),rhythm:read('integral-rhythm-'+s+'/'+page)}
	})
	const r=b.input.relations,old=a.input.relations
	const changes=r.signals.slice(old.signals.length)
	if(!changes.length){
		assert.deepEqual(a,b)
		continue
	}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const added=b.e.beams.foundIds.filter(i=>!a.e.beams.foundIds.includes(i))
	assert.equal(added.length,changes.length)
	beamAudit(byId,a.input,b.input,a,b,added)
	assert.deepEqual({...b.trace,beams:a.trace.beams},a.trace)
	const map=new Map(b.trace.beams)
	for(const [i,t] of a.trace.beams)assert.deepEqual(map.get(i),t)
	const x=a.e,y=b.e
	const links=r.links.beamStem.length-old.links.beamStem.length
	for(const k of ['found','tp','idsr']){
		x.beams[k]+=added.length
		x.cond.beams[k]+=added.length
	}
	assert.deepEqual(new Set(y.beams.foundIds),new Set([...x.beams.foundIds,...added]))
	x.beams.foundIds=y.beams.foundIds
	const expected=new Set(x.stemBeam.foundIds)
	for(const k of ['recalled','ok'])x.stemBeam[k]+=links
	x.cond.stemBeam.recalled+=links
	const c=x.stemBeam.beamCount
	c.wrong-=links
	c.ambiguousWithTruth+=links
	c.errs['1→0']-=links
	if(!c.errs['1→0'])delete c.errs['1→0']
	const ctx=index(a.input),im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(ctx,im),base=run()
	assert.deepEqual(base,changes.map(t=>t.proof))
	for(const {proof:p,beams:[id]} of changes){
		const [beam]=map.get(id)
		assert.deepEqual(map.get(id),[beam])
		assert(added.includes(beam))
		const pts=ctx.raw.get(p.line).points
		const hits=pts.filter(([x,y])=>maskAt(byId.get(beam),Math.round(x),Math.round(y))).length
		const group=b.rhythm.groups.find(t=>t.members.includes(p.members[0]))
		assert.deepEqual(group.members,p.members)
		assert(!group.events.length&&group.issues.includes('grindă-ambiguă'))
		for(const i of p.members){
			const key=new Map(b.trace.stems).get(i)+':'+beam
			assert(!expected.has(key))
			expected.add(key)
			const s=r.stems.find(t=>t.id===i)
			assert(s.hypothesis&&s.alternatives.some(t=>t.beamCount===0))
			for(const j of s.heads)assert.equal(r.heads.find(h=>h.id===j).duration,null)
		}
		report.push({page,beam,hits,total:pts.length,proof:p})
	}
	assert.deepEqual(new Set(y.stemBeam.foundIds),expected)
	x.stemBeam.foundIds=y.stemBeam.foundIds
	assert.deepEqual(y,x)
	for(const {proof:p,before,beams:[id]} of [...changes].reverse()){
		r.signals.pop()
		assert.equal(r.beams.pop().id,id)
		assert.deepEqual(r.beamGroups.pop(),p.members)
		for(const s of [...before.stems].reverse()){
			const contact=s.id===p.detached?'detached':'joint'
			assert.deepEqual(r.links.beamStem.pop(),{stemId:s.id,beamId:id,hypothesis:true,contact})
		}
		for(const k of ['heads','stems'])for(const t of before[k])r[k][r[k].findIndex(x=>x.id===t.id)]=t
		r.unexplained[r.unexplained.findIndex(t=>t.kind===before.record.kind&&t.id===p.record)]=before.record
	}
	assert.deepEqual(a.input,b.input)
	for(const e of ctx.g.edges){
		const v=e.a
		e.a=e.b
		e.b=v
		e.points.reverse()
	}
	assert.deepEqual(run(),base)
	for(const p of base){
		const reject=()=>assert(!run().some(t=>t.line===p.line))
		for(const id of new Set([...p.edges,...p.loop||[],...p.arms||[],p.shaft])){
			const points=ctx.g.edges.find(e=>e.id===id).points
			const [x,y]=points[Math.floor(points.length/2)].map(Math.round)
			const k=y*im.width+x,value=im.v[k]
			assert(value)
			im.v[k]=0
			reject()
			im.v[k]=value
			cuts++
		}
		const rows=ctx.rows
		ctx.rows=new Map([...rows].filter(([,label])=>label!==p.row))
		reject()
		ctx.rows=rows
		old.symbols.push({lineIds:[p.line]})
		reject()
		old.symbols.pop()
		old.stems.push({...old.stems.find(t=>t.id===p.members[0]),id:-1})
		reject()
		old.stems.pop()
		assert.deepEqual(run(),base)
	}
}
const [prior,next]=stages.map(s=>read('rhythm-census-'+s))
assert(report.length&&cuts)
assert.equal(next.sum.complete,prior.sum.complete+report.length)
for(const k of ['verified','projected','events','unverified','conflicts','wrongValue','ambiguous','missing','dotted'])assert.equal(next.sum[k],prior.sum[k])
for(const [i,t] of prior.reference.entries()){
	const q=next.reference[i]
	if(!report.some(v=>v.page===t.page&&t.beams.includes(v.beam)))assert.deepEqual(q,t)
	else assert(!t.complete&&q.complete)
}
const result={counts,cuts,report}
fs.writeFileSync(root+name+'.json',JSON.stringify(result,null,'\t'))
console.log({counts,cuts})
