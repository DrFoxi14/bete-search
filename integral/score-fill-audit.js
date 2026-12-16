'use strict'
// Reference-only comparison. Never feed an annotation to the compiler.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {subsystem}=require('./score-equations')
const dir='data/int-results/score-system/'
const summary={emptyBefore:0,stillEmpty:0,incompatible:0,both:0,unique:0,verifiedFill:0,wrongFill:0,unknown:0}
const changes=[],sync=[]
for(const page of pages){
	const read=s=>JSON.parse(fs.readFileSync(dir+page+s+'.json','utf8'))
	const prior=read('.open'),current=read('.fill')
	const {vars,components}=current
	const trace={}
	evalPage(page,'data/int-results/integral-ledger-fragments',trace)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const heads=new Map(trace.heads),stems=new Map(trace.stems)
	function owners(t){
		const nodes=t.heads.map(i=>byId.get(heads.get(i)))
		if(!nodes.length||nodes.some(n=>!n||!['noteheadFull','noteheadHalf'].includes(n.cls)||!n.out.includes(stems.get(t.ref))))return null
		return nodes
	}
	assert.deepEqual(current.spans,prior.spans)
	assert.equal(vars.length,prior.vars.length)
	for(const [id,t] of vars.entries()){
		const old=prior.vars[id]
		assert.equal(t.ref,old.ref)
		assert.equal(t.kind,old.kind)
		if(old.choices.length){
			assert.deepEqual(t.choices.map(({ticks,...o})=>o),old.choices.map(({ticks,...o})=>o))
			continue
		}
		summary.emptyBefore++
		const c=components.find(c=>c.ids.includes(id)),supported=c.support[c.ids.indexOf(id)]
		const fills=[...new Set(supported.map(i=>t.choices[i].hollow))]
		assert(t.choices.every(o=>o.revise?.length&&o.revise.every(i=>t.heads.includes(i))))
		const nodes=owners(t)
		const record={page,stem:t.ref,heads:t.heads,fills,reference:nodes?.map(n=>n.cls)||null}
		changes.push(record)
		if(!t.choices.length)summary.stillEmpty++
		else if(!fills.length)summary.incompatible++
		else if(fills.length>1)summary.both++
		else{
			summary.unique++
			if(!nodes)summary.unknown++
			else if(nodes.every(n=>(n.cls==='noteheadHalf')===fills[0]))summary.verifiedFill++
			else summary.wrongFill++
		}
	}
	for(const c of components){
		const indices=c.rows.filter(i=>current.rows[i].kind==='synchrony')
		if(!indices.length||!c.witnesses.length)continue
		const rows=current.rows.map(t=>({...t,target:BigInt(t.target),terms:t.terms.map(a=>({...a,values:a.values.map(BigInt)}))}))
		const restrictions=[],events=[]
		for(const [k,id] of c.ids.entries()){
			const t=vars[id]
			if(t.kind==='beam')continue
			const nodes=t.kind==='stem'?owners(t):null
			const event={id,ref:t.ref,kind:t.kind,support:c.support[k],retained:t.retained,allowed:null}
			events.push(event)
			if(!nodes||nodes.some(n=>n.out.some(j=>byId.get(j).cls.startsWith('flag'))))continue
			const valid=t.choices.map(o=>nodes.every(n=>{
				const marks=n.out.map(j=>byId.get(j))
				return !o.flag&&o.hollow===(n.cls==='noteheadHalf')&&o.count===marks.filter(q=>q.cls==='beam').length&&
					o.d===marks.filter(q=>q.cls==='augmentationDot'&&q.in.includes(n.id)).length
			}))
			event.allowed=valid.flatMap((ok,i)=>ok?[i]:[])
			restrictions.push(rows.length)
			rows.push({target:1n,terms:[{id,values:valid.map(b=>BigInt(b))}]})
		}
		const sizes=vars.map(t=>t.choices.length)
		const fits=ids=>subsystem(sizes,rows,[...ids,...restrictions])
		sync.push({page,events,checked:restrictions.length,spans:indices.map(i=>current.spans[rows[i].span]),
			excluded:events.filter(t=>t.allowed&&!t.support.some(i=>t.allowed.includes(i))).map(t=>t.ref),
			excludedAfterGuard:events.filter(t=>t.allowed&&!t.retained.some(i=>t.allowed.includes(i))).map(t=>t.ref),
			compatible:fits(c.rows),withoutSync:fits(c.rows.filter(i=>!indices.includes(i)))})
	}
}
assert.equal(summary.emptyBefore,summary.stillEmpty+summary.incompatible+summary.both+summary.unique)
fs.writeFileSync(dir+'fill-audit.json',JSON.stringify({summary,changes,sync},null,'\t'))
console.log(summary,sync.map(({events,spans,...t})=>t))
