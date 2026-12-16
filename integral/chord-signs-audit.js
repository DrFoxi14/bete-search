'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('chord-signs')
const root='data/int-results/',report=[]
const main=new Set(['noteheadFull','noteheadHalf','noteheadWhole'])
const totals={pages:pages.length,reference:0,before:0,after:0,added:0,ambiguous:0}
for(const page of pages){
	const [old,next]=stages.map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input,r:input.relations}
	})
	assert.deepEqual(old.trace,next.trace)
	assert.deepEqual(old.e,next.e)
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const signs=nodes.filter(t=>t.cls.startsWith('accidental'))
	const H=new Map(next.trace.heads),S=new Map(next.trace.stems)
	const {r}=next
	const added=r.links.accidentalHead.slice(old.r.links.accidentalHead.length)
	const truth=new Set(nodes.filter(t=>main.has(t.cls)).flatMap(h=>h.out
		.filter(i=>byId.get(i).cls.startsWith('accidental')).map(i=>[h.id,i].join('/'))))
	totals.reference+=truth.size
	totals.before+=old.r.links.accidentalHead.length
	const accepted=new Set()
	for(const t of r.links.accidentalHead){
		const head=H.get(t.head),stem=S.get(t.chord),h=byId.get(head)
		assert(h&&main.has(h.cls))
		assert.equal(r.links.accidentalHead.filter(l=>l.symbol===t.symbol||l.head===t.head).length,1)
		const mark=r.symbols.find(z=>z.id===t.symbol)
		assert(!r.keyFragments.some(f=>f.members.some(q=>q.symbol===mark.id)))
		const samples=mark.edges.flatMap(id=>next.input.res.graph.edges.find(e=>e.id===id).points)
		const count=ref=>samples.filter(([x,y])=>{
			const u=Math.round(x)-ref.left,v=Math.round(y)-ref.top
			return u>=0&&v>=0&&u<ref.w&&v<ref.h&&ref.mask[u+v*ref.w]
		}).length
		const refs=signs.filter(n=>count(n)>0)
		assert.equal(refs.length,1)
		const [ref]=refs,hits=count(ref)
		assert(h.out.includes(ref.id)&&ref.in.includes(head))
		const pair=[head,ref.id].join('/')
		assert(truth.has(pair)&&!accepted.has(pair)&&!ref.in.some(i=>byId.get(i).cls==='keySignature'))
		accepted.add(pair)
		totals.after++
		if(!added.includes(t))continue
		assert(t.hypothesis&&h.out.includes(stem))
		assert.deepEqual(t.readings,mark.kind==='becar-sau-diez'?['becar','diez']:[mark.kind])
		totals.added++
		if(t.readings.length>1)totals.ambiguous++
		assert(t.readings.includes(({accidentalNatural:'becar',accidentalSharp:'diez'})[ref.cls]))
		report.push({page,head,stem,sign:ref.id,kind:mark.kind,reference:ref.cls,contacts:t.contacts.length,hits,samples:samples.length})
	}
	r.links.accidentalHead.splice(old.r.links.accidentalHead.length)
	assert.deepEqual(next.input,old.input)
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify(report,null,2))
assert.equal(totals.after,totals.before+totals.added)
fs.writeFileSync(root+name+'-totals.json',JSON.stringify(totals,null,2))
console.log(totals)
