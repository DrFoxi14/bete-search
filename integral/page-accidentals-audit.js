'use strict'
// Evaluation only. Identify the mark independently of its proposed owner.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {pixels}=require('./gap-mass')
const names={diez:'accidentalSharp',becar:'accidentalNatural',bemol:'accidentalFlat','dublu-diez':'accidentalDoubleSharp'}
const totals={pages:0,reference:0,ownersFound:0,links:0,confirmed:0,typed:0,untyped:0,wrongType:0,wrongOwner:0,unverified:0,duplicate:0}
const contacts=process.argv.includes('--contacts')
const continued=contacts||process.argv.includes('--continuations')
const review=continued||process.argv.includes('--review')
const reports=[],missingByClass={}
for(const page of pages){
	const dir='data/int-results/integral-'+(contacts?'chord-contacts':continued?'chord-continuations':review?'island-signs':'pen-row-contact')
	const {relations:r,res:{graph:g}}=JSON.parse(fs.readFileSync(dir+'/'+page+'.json'))
	const trace={}
	evalPage(page,dir,trace)
	const owners=new Map(trace.heads),mapped=new Set(owners.values())
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const marks=nodes.filter(n=>n.cls.startsWith('accidental'))
	const samples=s=>[...(s.edges||[]).flatMap(i=>g.edges[i].points),...(s.masses||[]).flatMap(i=>pixels(g.masses[i]))]
	const reference=new Set(),confirmed=new Set(),records=[]
	for(const m of marks)for(const id of m.in){
		const n=byId.get(id)
		if(!n.cls.startsWith('notehead')||!n.out.includes(m.id))continue
		reference.add([m.id,id].join('/'))
		if(mapped.has(id))totals.ownersFound++
	}
	totals.pages++
	totals.reference+=reference.size
	for(const t of r.links.accidentalHead){
		totals.links++
		const s=r.symbols.find(q=>q.id===t.symbol)
		assert(s&&r.heads.some(h=>h.id===t.head))
		const pts=samples(s)
		const hits=marks.filter(n=>pts.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y))))
		const owner=owners.get(t.head)
		const record={symbol:s.id,head:t.head,kind:s.kind,owner,hits:hits.map(n=>n.id)}
		records.push(record)
		if(hits.length!==1||owner===undefined){
			totals.unverified++
			record.status='unverified'
			continue
		}
		const [m]=hits,key=[m.id,owner].join('/')
		if(!reference.has(key)){
			totals.wrongOwner++
			record.status='wrongOwner'
			continue
		}
		if(confirmed.has(key)){
			totals.duplicate++
			record.status='duplicate'
			continue
		}
		confirmed.add(key)
		totals.confirmed++
		record.status=!names[s.kind]?'untyped':names[s.kind]===m.cls?'typed':'wrongType'
		totals[record.status]++
	}
	const missing=[...reference].filter(k=>!confirmed.has(k))
	const signs=r.symbols.filter(s=>['dublu-diez','diez','becar','bemol','becar-sau-diez','alterație-nedeterminată'].includes(s.kind))
		.map(s=>({id:s.id,pts:samples(s)}))
	const gaps=missing.map(key=>{
		const [id,owner]=key.split('/').map(Number),mark=byId.get(id)
		const row=missingByClass[mark.cls]??={noOwner:0,noMark:0,keyFragment:0,open:0}
		const symbols=signs.filter(t=>t.pts.some(([x,y])=>maskAt(mark,Math.round(x),Math.round(y)))).map(t=>t.id)
		const code=!mapped.has(owner)?'noOwner':!symbols.length?'noMark':
			r.keyFragments?.some(f=>f.members.some(t=>symbols.includes(t.symbol)))?'keyFragment':'open'
		row[code]++
		return {key,symbols,code}
	})
	reports.push({page,records,missing,gaps})
}
assert.equal(totals.pages,15)
assert.equal(totals.links,totals.confirmed+totals.wrongOwner+totals.unverified+totals.duplicate)
assert.equal(totals.confirmed,totals.typed+totals.untyped+totals.wrongType)
assert.equal(Object.values(missingByClass).flatMap(Object.values).reduce((a,b)=>a+b,0),totals.reference-totals.confirmed)
if(review){
	assert.equal(totals.wrongOwner,0)
	assert.equal(totals.wrongType,0)
	assert.equal(totals.duplicate,0)
	assert.equal(totals.unverified,0)
}
console.log(totals,missingByClass)
fs.writeFileSync('data/int-results/page-accidentals'+(contacts?'-contacts':continued?'-continuations':review?'-review':'')+'.json',JSON.stringify({totals,missingByClass,reports}))
