'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('flag-shaft-gap')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const counts=stages.map(()=>({})),report=[]
for(const page of pages){
	const [a,b]=stages.map((s,i)=>{
		const dir=root+'integral-'+s,trace={},e=evalPage(page,dir,trace),c=counts[i]
		const {heads:h,stems:v,headStem:l,flags:f}=e
		for(const [k,n] of Object.entries({heads:h.tpMain,headFP:h.fp.length,stems:v.found,stemFP:v.fp.length,
			links:l.recalled,wrong:l.wrong,unverified:l.unverifiable,flags:f.found,flagFP:f.fp,owner:f.stemOk,level:f.levelOk}))
			c[k]=(c[k]||0)+n
		return {trace,e,input:read('integral-'+s+'/'+page),rhythm:read('integral-rhythm-'+s+'/'+page)}
	})
	const r=b.input.relations,g=b.input.res.graph
	const changes=r.signals.slice(a.input.relations.signals.length)
	assert.deepEqual(a.rhythm,b.rhythm)
	if(!changes.length){
		assert.deepEqual(a,b)
		continue
	}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const x=a.e,y=b.e,H=new Map(b.trace.heads),S=new Map(b.trace.stems)
	for(const [id,ref] of a.trace.heads)assert.equal(H.get(id),ref)
	for(const [id,ref] of a.trace.stems)assert.equal(S.get(id),ref)
	assert.deepEqual(a.trace.beams,b.trace.beams)
	const stems=new Set(a.trace.stemIds),links=new Set(x.headStem.foundIds),flags=new Set(x.flags.foundIds)
	for(const t of changes.reverse()){
		const p=t.proof,h=r.heads.pop(),s=r.stems.pop(),head=H.get(h.id),stem=S.get(s.id)
		assert.equal(r.signals.pop(),t)
		assert.deepEqual(r.links.headStem.pop(),{stemId:s.id,headId:h.id,contact:'detached',hypothesis:true})
		assert(h.hypothesis&&s.hypothesis&&h.duration===null&&h.alternatives[0].fill==='unresolved')
		assert.equal(s.detachedEnd,p.tip)
		assert.equal(byId.get(head).cls,'noteheadFull')
		const children=byId.get(head).out
		assert(children.includes(stem)&&!stems.has(stem))
		stems.add(stem)
		links.add(head+':'+stem)
		const refs=children.filter(i=>byId.get(i).cls.startsWith('flag'))
		assert.equal(refs.length,1)
		const [flag]=refs
		assert(!flags.has(flag))
		flags.add(flag)
		const overlap=(pts,id)=>{
			const hits=pts.filter(([x,y])=>maskAt(byId.get(id),Math.round(x),Math.round(y))).length
			assert(hits)
			return {hits,total:pts.length}
		}
		const samples=ids=>ids.flatMap(i=>g.edges.find(e=>e.id===i).points)
		report.push({page,head,stem,flag,terminal:p.headEdge==null?undefined:overlap(samples([p.headEdge]),head),shaft:overlap(samples(p.edges),stem),arm:overlap(samples(p.body),flag),crossing:p.crossing})
		const miss=x.heads.fn.find(t=>t.id===head)
		assert(miss)
		x.heads.fn.splice(x.heads.fn.indexOf(miss),1)
		x.cond.fnWhy[miss.why]--
		x.heads.fillConf.noteheadFull['plin|gol']++
		x.heads.tpMain++
		x.heads.idsr++
		x.cond.heads.tp++
		x.cond.heads.idsr++
		for(const k of ['tp','found','idsr']){
			x.stems[k]++
			x.cond.stems[k]++
		}
		for(const k of ['recalled','ok','bothFound','idsr'])x.headStem[k]++
		x.cond.headStem.recalled++
		x.stemBeam.beamCount.n++
		x.stemBeam.beamCount.exact++
		for(const k of ['found','hyp','tp','stemOk','levelOk'])x.flags[k]++
		x.cond.flagsOnOk++
		for(const u of t.before)r.unexplained[r.unexplained.findIndex(q=>q.kind===u.kind&&q.id===u.id)]=u
	}
	assert.deepEqual(stems,new Set(b.trace.stemIds))
	assert.deepEqual(links,new Set(y.headStem.foundIds))
	assert.deepEqual(flags,new Set(y.flags.foundIds))
	x.headStem.foundIds=y.headStem.foundIds
	x.flags.foundIds=y.flags.foundIds
	assert.deepEqual(x,y)
	assert.deepEqual(a.input,b.input)
}
assert(report.length)
assert.deepEqual(...stages.map(s=>read('rhythm-census-'+s)))
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,'\t'))
console.log(counts,report)
