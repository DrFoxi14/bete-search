'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {pixels}=require('./gap-mass')
const {stages,name}=require('./beam-stages').select('port-ownership')
const root='data/int-results/'
const counts=stages.map(()=>({main:0,fp:0,unverifiable:0})),report=[]
for(const page of pages){
	const [old,next]=stages.map((stage,i)=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		counts[i].main+=e.heads.tpMain
		counts[i].fp+=e.heads.fp.length
		counts[i].unverifiable+=e.headStem.unverifiable
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json'))
		const rhythm=JSON.parse(fs.readFileSync(root+'integral-rhythm-'+stage+'/'+page+'.json'))
		return {trace,e,input,rhythm}
	})
	const {relations:r,res:{graph:g}}=next.input
	const changes=r.signals.slice(old.input.relations.signals.length)
	if(!changes.length){assert.deepEqual(next,old);continue}
	assert.deepEqual(next.trace,old.trace)
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const a=old.e,b=next.e
	const removed=changes.map(q=>q.proof.drop)
	const fewer=h=>({...h,idsr:h.idsr-removed.length,fp:h.fp.filter(q=>!removed.includes(q.id))})
	assert.deepEqual(b,{...a,heads:fewer(a.heads),cond:{...a.cond,heads:fewer(a.cond.heads)},
		headStem:{...a.headStem,idsr:a.headStem.idsr-removed.length,unverifiable:a.headStem.unverifiable-removed.length}})
	for(const t of changes.reverse()){
		const {proof:p,before}=t
		const s=r.stems.find(s=>s.id===p.stem),hook=r.signals[p.signal]
		const stem=byId.get(new Map(next.trace.stems).get(p.stem))
		const keep=byId.get(new Map(next.trace.heads).get(p.keep))
		const [beam]=new Map(next.trace.beams).get(hook.beams[0])
		assert(a.heads.fp.some(q=>q.id===p.drop&&q.gt===beam))
		assert(keep.out.includes(stem.id)&&keep.out.includes(beam))
		assert.deepEqual(s.heads,[p.keep])
		assert.deepEqual(hook.heads,[p.keep])
		const pts=pixels(g.masses[p.mass])
		const rows=nodes.filter(n=>n.cls==='staffLine'&&pts.some(q=>maskAt(n,...q)))
		assert.equal(rows.length,1)
		assert(pts.every(q=>[stem,byId.get(beam),...rows].some(n=>maskAt(n,...q))))
		assert(!nodes.some(n=>n.cls.startsWith('notehead')&&pts.some(q=>maskAt(n,...q))))
		report.push({page,stem:stem.id,head:keep.id,beam,row:rows[0].id,pixels:pts.length})
		for(const key of ['beamDomains','inkDomains']){
			const d=old.rhythm[key].find(q=>q.members.includes(s.id))
			const event=d.events.find(e=>e.stem===s.id)
			assert.deepEqual(event.counts,[1,2])
			assert.equal(event.duration,null)
			event.heads=[p.keep]
			d.warnings=[...new Set([...d.warnings,t.kind])].sort()
		}
		const group=old.rhythm.groups.find(q=>q.members.includes(s.id))
		group.warnings=[...new Set([...group.warnings,t.kind])].sort()
		assert.equal(r.signals.pop(),t)
		s.heads=before.heads
		hook.heads=before.signalHeads
		for(const {key,i,heads} of before.contacts)r[key][i].touches.heads=heads
		r.heads.splice(before.head.index,0,before.head.item)
		r.links.headStem.splice(before.link.index,0,before.link.item)
	}
	assert.deepEqual(next.input,old.input)
	assert.deepEqual(next.rhythm,old.rhythm)
}
const [prior,current]=stages.map(s=>require('../'+root+'rhythm-census-'+s+'.json'))
assert(report.length)
for(const [i,t] of prior.reference.entries()){
	const q=current.reference[i]
	if(t.complete)assert.deepEqual(q,t)
	if(!t.complete&&q.complete)assert(report.some(v=>v.page===q.page&&q.stems.includes(v.stem)))
}
assert.equal(current.sum.complete,prior.sum.complete+report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,'\t'))
console.log(counts,report)
