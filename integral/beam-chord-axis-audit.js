'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {beamAudit}=require('./group-audit')
const {stages,name}=require('./beam-stages').select('beam-chord-axis')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const report=[],counts=stages.map(()=>({beams:0,fp:0,recalled:0,wrong:0,unverifiable:0}))
const [old,next]=stages.map(s=>read('rhythm-census-'+s))
for(const page of pages){
	const [a,b]=stages.map((s,i)=>{
		const dir='integral-'+s,trace={},e=evalPage(page,root+dir,trace)
		counts[i].beams+=e.beams.found
		counts[i].fp+=e.beams.fp.length
		for(const k of ['recalled','wrong','unverifiable'])counts[i][k]+=e.stemBeam[k]
		return {trace,e,input:read(dir+'/'+page)}
	})
	const r=b.input.relations,g=b.input.res.graph
	const changes=r.signals.filter(t=>t.source===name)
	if(!changes.length){
		assert.deepEqual(a,b)
		continue
	}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const x=a.e,y=b.e
	const added=y.beams.foundIds.filter(i=>!x.beams.foundIds.includes(i))
	assert.equal(added.length,changes.length)
	const groups=beamAudit(byId,a.input,b.input,a,b,added)
	assert(groups.every(t=>!t.before.complete&&t.after.complete))
	const links=new Set(x.stemBeam.foundIds),stems=new Map(b.trace.stems)
	for(const t of changes.reverse()){
		const p=t.proof,before=t.before
		assert.equal(r.signals.pop(),t)
		assert.equal(t.kind,'grindă-ambiguă')
		const group=next.report.find(q=>q.page===page&&q.members.includes(p.stems[0]))
		assert(group.complete&&group.issues.includes(t.kind))
		{
			assert.deepEqual(r.beamGroups.pop(),p.stems)
			assert(before.sites.every(s=>!s.beams.length))
			assert.equal(before.part.id,p.tail)
			assert.equal(t.beams.length,1)
		}
		for(const id of t.beams.slice().reverse()){
			const bar=r.beams.find(q=>q.id===id)
			const refs=new Map(b.trace.beams).get(id)
			assert.equal(refs.length,1)
			const [ref]=refs
			const pts=bar.edges.flatMap(i=>g.edges.find(e=>e.id===i).points)
			const hits=pts.filter(([x,y])=>maskAt(byId.get(ref),Math.round(x),Math.round(y))).length
			assert(hits)
			report.push({page,ref,stems:bar.stems.map(i=>stems.get(i)),hits,total:pts.length})
			assert.equal(r.beams.pop(),bar)
			assert.equal(b.trace.beams.pop()[0],id)
			for(const i of bar.stems){
				const key=stems.get(i)+':'+ref
				assert(!links.has(key))
				links.add(key)
			}
			const removed=r.links.beamStem.splice(-bar.stems.length)
			assert(removed.every(a=>a.beamId===id&&a.hypothesis))
			assert.deepEqual(new Set(removed.map(a=>a.stemId)),new Set(bar.stems))
			for(const c of [x.beams,x.cond.beams]){
				c.tp++
				c.idsr++
				if(added.includes(ref))c.found++
			}
			for(const k of ['ok','recalled'])x.stemBeam[k]+=bar.stems.length
			x.cond.stemBeam.recalled+=bar.stems.length
		}
		for(const s of before.sites){
			const v=r.stems.find(w=>w.id===s.id)
			assert(v.hypothesis&&v.beams.length===v.beamCount)
			if(s.beamCount!==v.beamCount){
				assert(v.alternatives.some(q=>q.beamCount===s.beamCount))
				const c=x.stemBeam.beamCount,k=v.beamCount+'→'+s.beamCount
				assert(c.errs[k]>0)
				if(!--c.errs[k])delete c.errs[k]
				c.wrong--
				c.ambiguousWithTruth++
			}
			r.stems[r.stems.indexOf(v)]=s
		}
		const prior=new Map(a.trace.stems)
		assert.equal(prior.get(p.tail),stems.get(p.stems[0]))
		assert(!stems.has(p.tail))
		a.trace.stems=a.trace.stems.filter(([i])=>i!==p.tail)
		for(const c of [x.stems,x.cond.stems]){
			c.idsr--
			c.tp--
		}
		x.stems.dup--
		x.headStem.idsr--
		x.headStem.ok--
		const counts=x.stemBeam.beamCount
		assert(counts.errs['1→0']>0)
		if(!--counts.errs['1→0'])delete counts.errs['1→0']
		counts.n--
		counts.wrong--
		assert(!r.links.headStem.some(t=>t.stemId===p.tail))
		assert(!r.heads.some(h=>h.stems.includes(p.tail)))
		assert(!r.unexplained.some(t=>t.touches.stems.includes(p.tail)))
		r.stems.splice(before.index,0,before.part)
		r.signals.splice(before.signal,0,before.warning)
		r.links.headStem=before.links
		for(const h of before.heads){
			const i=r.heads.findIndex(q=>q.id===h.id)
			assert.equal(r.heads[i].duration,null)
			r.heads[i]=h
		}
		for(const u of before.records||[])r.unexplained[r.unexplained.findIndex(q=>q.kind===u.kind&&q.id===u.id)]=u
	}
	assert.deepEqual(new Set(y.beams.foundIds),new Set([...x.beams.foundIds,...added]))
	assert.deepEqual(new Set(y.stemBeam.foundIds),links)
	x.beams.foundIds=y.beams.foundIds
	x.stemBeam.foundIds=y.stemBeam.foundIds
	assert.deepEqual(a,b)
}
assert(report.length)
const recovered=counts[1].beams-counts[0].beams
const created=recovered
assert.deepEqual(next.sum,{...old.sum,complete:old.sum.complete+recovered,groups:old.sum.groups+created,blocked:old.sum.blocked+created})
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,'\t'))
console.log(counts,report)
