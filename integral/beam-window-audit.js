'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {index}=require('./cross-index')
const {stages,name,detect}=require('./beam-stages').select('beam-window')
const root='data/int-results/'
const read=s=>JSON.parse(fs.readFileSync(root+s+'.json','utf8'))
const report=[],counts=stages.map(()=>({recalled:0,wrong:0,unverifiable:0,gt:0}))
let cuts=0
for(const page of pages){
	const [a,b]=stages.map((s,i)=>{
		const dir=root+'integral-'+s,trace={},e=evalPage(page,dir,trace)
		for(const k of Object.keys(counts[i]))counts[i][k]+=e.stemBeam[k]
		return {trace,e,input:read('integral-'+s+'/'+page),rhythm:read('integral-rhythm-'+s+'/'+page)}
	})
	const r=b.input.relations,old=a.input.relations
	const changes=r.signals.slice(old.signals.length)
	if(!changes.length){
		assert.deepEqual(a,b)
		continue
	}
	assert.deepEqual(a.trace,b.trace)
	const x=a.e,y=b.e
	for(const k of ['recalled','ok'])x.stemBeam[k]+=changes.length
	x.cond.stemBeam.recalled+=changes.length
	const expected=new Set(x.stemBeam.foundIds)
	const ctx=index(a.input),im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(ctx,im),base=run()
	assert.deepEqual(base,changes.map(t=>t.proof))
	for(const p of base){
		const stem=new Map(a.trace.stems).get(p.stem),beams=new Map(a.trace.beams).get(p.beam)
		assert.equal(beams.length,1)
		const [beam]=beams,key=stem+':'+beam
		assert(!expected.has(key))
		expected.add(key)
		const group=b.rhythm.groups.find(t=>t.members.includes(p.stem))
		assert(group.issues.includes('contact-prin-gol')&&!group.events.length)
		const s=r.stems.find(t=>t.id===p.stem)
		assert(s.hypothesis&&s.beamCount===1&&s.alternatives.some(t=>t.beamCount===0))
		for(const id of s.heads)assert.equal(r.heads.find(h=>h.id===id).duration,null)
		report.push({page,stem,beam,members:group.members,proof:p})
	}
	assert.deepEqual(new Set(y.stemBeam.foundIds),expected)
	x.stemBeam.foundIds=y.stemBeam.foundIds
	assert.deepEqual(x,y)
	for(const {proof:p,before} of [...changes].reverse()){
		r.signals.pop()
		assert.deepEqual(r.links.beamStem.pop(),{stemId:p.stem,beamId:p.beam,hypothesis:true,contact:'detached'})
		r.beamGroups[r.beamGroups.findIndex(g=>g.includes(p.stem))]=before.group
		for(const [k,items] of [['heads',before.heads],['stems',[before.stem]],['beams',[before.beam]]])
			for(const t of items)r[k][r[k].findIndex(x=>x.id===t.id)]=t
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
		const reject=()=>assert(!run().some(t=>t.stem===p.stem))
		const s=old.stems.find(t=>t.id===p.stem)
		ctx.isolated.push({...s,id:-1})
		reject()
		ctx.isolated.pop()
		const rows=ctx.rows
		ctx.rows=new Map([...rows].filter(([,label])=>label!==p.row))
		reject()
		ctx.rows=rows
		for(const i of [p.edge,...p.branches]){
			const points=ctx.g.edges.find(e=>e.id===i).points
			cut(points[Math.floor(points.length/2)])
		}
		const U=([x,y])=>x*old.frame.d[0]+y*old.frame.d[1]
		const bound=i=>U(old.stems.find(t=>t.id===i).freePoint)
		const span=ctx.raw.get(p.line).points.filter(t=>U(t)>bound(p.left)&&U(t)<bound(p.right))
		cut(span[Math.floor(span.length/2)])
		function cut(point){
			const [x,y]=point.map(Math.round)
			const k=y*im.width+x,value=im.v[k]
			assert(value)
			im.v[k]=0
			reject()
			im.v[k]=value
			cuts++
		}
		assert.deepEqual(run(),base)
	}
}
const [prior,next]=stages.map(s=>read('rhythm-census-'+s))
assert(report.length&&cuts)
assert.equal(next.sum.complete,prior.sum.complete+report.length)
for(const k of ['verified','events','conflicts','wrongValue','ambiguous','missing','dotted'])assert.equal(next.sum[k],prior.sum[k])
for(const [i,t] of prior.reference.entries()){
	const q=next.reference[i]
	const added=report.filter(v=>v.page===t.page&&t.beams.includes(v.beam))
	if(!added.length)assert.deepEqual(q,t)
	else{
		assert(!t.complete&&q.complete)
		assert.deepEqual(t.absent.sb,added.map(v=>[v.stem,v.beam]))
		assert.deepEqual(q.matches,added.map(v=>v.members))
	}
}
const result={counts,cuts,report}
fs.writeFileSync(root+name+'.json',JSON.stringify(result,null,'\t'))
console.log({counts,cuts})
