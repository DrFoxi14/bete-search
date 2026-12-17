'use strict'
// Evaluation only. Identify the mark independently of its proposed owner.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {pixels}=require('./gap-mass')
const names={diez:'accidentalSharp',becar:'accidentalNatural',bemol:'accidentalFlat'}
const totals={pages:0,reference:0,ownersFound:0,links:0,confirmed:0,typed:0,untyped:0,wrongType:0,wrongOwner:0,unverified:0,duplicate:0}
const reports=[]
for(const page of pages){
	const dir='data/int-results/integral-pen-prefix-profile'
	const {relations:r,res:{graph:g}}=JSON.parse(fs.readFileSync(dir+'/'+page+'.json'))
	const trace={}
	evalPage(page,dir,trace)
	const owners=new Map(trace.heads),mapped=new Set(owners.values())
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const marks=nodes.filter(n=>n.cls.startsWith('accidental'))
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
		const pts=[...(s.edges||[]).flatMap(i=>g.edges[i].points),...(s.masses||[]).flatMap(i=>pixels(g.masses[i]))]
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
	reports.push({page,records,missing:[...reference].filter(k=>!confirmed.has(k))})
}
assert.equal(totals.pages,15)
assert.equal(totals.links,totals.confirmed+totals.wrongOwner+totals.unverified+totals.duplicate)
assert.equal(totals.confirmed,totals.typed+totals.untyped+totals.wrongType)
console.log(totals)
fs.writeFileSync('data/int-results/page-accidentals.json',JSON.stringify({totals,reports}))
