'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('sign-branches')
const root='data/int-results/',report=[]
const totals={pages:pages.length,ambiguous:0,becar:0,diez:0,linked:0,remaining:0,links:0}
for(const page of pages){
	const [old,next]=stages.map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input,r:input.relations}
	})
	assert.deepEqual(old.trace,next.trace)
	assert.deepEqual(old.e,next.e)
	const {nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const signs=nodes.filter(t=>t.cls.startsWith('accidental'))
	const {r}=next,H=new Map(next.trace.heads),seen=new Set()
	totals.ambiguous+=old.r.symbols.filter(t=>t.kind==='becar-sau-diez').length
	totals.remaining+=r.symbols.filter(t=>t.kind==='becar-sau-diez').length
	totals.links+=r.links.accidentalHead.length
	for(const [i,mark] of r.symbols.entries()){
		if(!mark.branchProof)continue
		const {before,c}=mark.branchProof
		assert(mark.hypothesis&&before.mark.kind==='becar-sau-diez')
		assert.equal(c.kind,mark.kind)
		assert.equal(c.symbol,mark.id)
		const samples=mark.edges.flatMap(id=>next.input.res.graph.edges.find(e=>e.id===id).points)
		const count=ref=>samples.filter(([x,y])=>{
			const u=Math.round(x)-ref.left,v=Math.round(y)-ref.top
			return u>=0&&v>=0&&u<ref.w&&v<ref.h&&ref.mask[u+v*ref.w]
		}).length
		const refs=signs.filter(n=>count(n)>0)
		assert.equal(refs.length,1)
		const [ref]=refs
		assert.equal(ref.cls,{becar:'accidentalNatural',diez:'accidentalSharp'}[mark.kind])
		assert(!seen.has(ref.id))
		seen.add(ref.id)
		totals[mark.kind]++
		const link=r.links.accidentalHead.find(t=>t.symbol===mark.id)
		if(link){
			assert(ref.in.includes(H.get(link.head)))
			assert.deepEqual(link.readings,[mark.kind])
			assert.deepEqual(before.readings,['becar','diez'])
			link.readings=before.readings
			totals.linked++
		}
		report.push({page,symbol:mark.id,ref:ref.id,kind:mark.kind,linked:!!link})
		r.symbols[i]=before.mark
	}
	assert.deepEqual(next.input,old.input)
}
assert.equal(totals.ambiguous-totals.remaining,report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({totals,report},null,2))
console.log(totals)
