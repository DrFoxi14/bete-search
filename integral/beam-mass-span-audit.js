'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {beamAudit,connected,status}=require('./group-audit')
const {asHook}=require('./beam-mass-span')
const {stages,name}=require('./beam-stages').select('beam-mass-span')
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
	const changes=r.signals.slice(a.input.relations.signals.length)
	if(!changes.length){
		assert.deepEqual(a,b)
		continue
	}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const x=a.e,y=b.e
	const added=y.beams.foundIds.filter(i=>!x.beams.foundIds.includes(i))
	assert.equal(added.length,changes.length)
	const alternative=structuredClone(b.input)
	for(const t of changes)for(const option of t.proof.alternatives)asHook(alternative.relations,option)
	const groups=beamAudit(byId,a.input,alternative,a,b,added)
	assert(groups.every(t=>!t.before.complete))
	const links=new Set(x.stemBeam.foundIds),stems=new Map(b.trace.stems)
	for(const t of changes.reverse()){
		const p=t.proof,bar=r.beams.at(-1)
		assert.equal(r.signals.pop(),t)
		assert.equal(t.kind,'grindă-ambiguă')
		assert.equal(bar.id,t.beams[0])
		const [id,refs]=b.trace.beams.at(-1)
		assert.equal(id,bar.id)
		assert.equal(refs.length,1)
		const [ref]=refs
		assert(added.includes(ref))
		const pts=p.edges.flatMap(i=>g.edges.find(e=>e.id===i).points)
		const hits=pts.filter(([x,y])=>maskAt(byId.get(ref),Math.round(x),Math.round(y))).length
		assert(hits)
		const group=next.report.find(q=>q.page===page&&q.members.includes(p.extra))
		assert(group.issues.includes(t.kind))
		const [component]=connected(byId,byId.get(ref).in.map(head=>({head})))
		assert.equal(status(component,r,b).complete,group.complete)
		if(!group.complete){
			assert.equal(p.alternatives.length,1)
			const [option]=p.alternatives
			const [short]=new Map(b.trace.beams).get(option.beam)
			const key=stems.get(option.release)+':'+short
			assert(!component.sb.some(pair=>pair.join(':')===key))
			assert(a.input.relations.links.beamStem.some(q=>q.beamId===option.beam&&q.stemId===option.release))
		}
		r.beams.pop()
		b.trace.beams.pop()
		const before=t.before
		for(const s of before.sites.slice().reverse()){
			const v=r.stems.find(w=>w.id===s.id)
			assert(v.hypothesis&&v.beams.length===v.beamCount)
			assert.equal(v.beams.at(-1),id)
			assert.deepEqual(r.links.beamStem.pop(),{stemId:s.id,beamId:id,hypothesis:true})
			const key=stems.get(s.id)+':'+ref
			assert(!links.has(key))
			links.add(key)
			r.stems[r.stems.indexOf(v)]=s
		}
		for(const h of before.heads){
			const i=r.heads.findIndex(q=>q.id===h.id)
			assert.equal(r.heads[i].duration,null)
			r.heads[i]=h
		}
		for(const u of before.records)r.unexplained[r.unexplained.findIndex(q=>q.kind===u.kind&&q.id===u.id)]=u
		r.beamGroups[r.beamGroups.findIndex(t=>t.includes(p.extra))]=before.group
		for(const c of [x.beams,x.cond.beams])for(const k of ['found','tp','idsr'])c[k]++
		for(const k of ['ok','recalled'])x.stemBeam[k]+=p.stems.length
		x.cond.stemBeam.recalled+=p.stems.length
		const c=x.stemBeam.beamCount
		assert(c.errs['1→0']>0)
		if(!--c.errs['1→0'])delete c.errs['1→0']
		c.wrong--
		c.ambiguousWithTruth++
		report.push({page,ref,primary:group.complete,stems:p.stems.map(i=>stems.get(i)),hits,total:pts.length})
	}
	assert.deepEqual(new Set(y.beams.foundIds),new Set([...x.beams.foundIds,...added]))
	assert.deepEqual(new Set(y.stemBeam.foundIds),links)
	x.beams.foundIds=y.beams.foundIds
	x.stemBeam.foundIds=y.stemBeam.foundIds
	assert.deepEqual(a,b)
}
assert(report.length)
assert.deepEqual(next.sum,{...old.sum,complete:old.sum.complete+report.filter(t=>t.primary).length})
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,'\t'))
console.log(counts,report)
