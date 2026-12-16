'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {link}=require('./grid-order')
const {fragments}=require('./key-fragments')
let attached=0,keys=0
for(const page of pages){
	const input=JSON.parse(require('fs').readFileSync('data/int-results/integral-grid-cycle/'+page+'.json','utf8'))
	const ctx=index(input),{r,g}=ctx
	const added=r.symbols.filter(s=>s.conflicts?.some(i=>r.ownershipConflicts[i]?.proof.kind==='grid-cycle'))
	if(!added.length)continue
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const ids=new Set(added.map(t=>t.id))
	const run=()=>link(ctx,im,added)
	const expected=r.links.accidentalHead.filter(t=>ids.has(t.symbol))
	r.links.accidentalHead=r.links.accidentalHead.filter(t=>!ids.has(t.symbol))
	const base=run()
	assert.deepEqual(base.links,expected)
	const prefix=fragments(base.openings)
	assert.deepEqual(prefix,r.keyFragments.filter(f=>f.members.some(t=>ids.has(t.symbol))))
	for(const t of expected){
		const reject=()=>assert(!run().links.some(a=>a.symbol===t.symbol))
		r.links.accidentalHead.push({head:t.head,symbol:-1})
		reject()
		r.links.accidentalHead.pop()
		const h=r.heads.find(a=>a.id===t.head)
		r.heads.push({...h,id:-1})
		reject()
		r.heads.pop()
		attached++
	}
	for(const f of prefix){
		const reject=()=>assert(!fragments(run().openings).some(t=>t.staff===f.staff))
		const first=added.find(t=>t.id===f.members[0].symbol)
		if(first.masses.length){
			const m=g.masses.find(t=>t.id===first.masses[0])
			const [y,x]=m.runs[0],k=y*im.width+x,saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
		}
		r.barlines.push({staves:[f.staff],U:f.members[0].right})
		reject()
		r.barlines.pop()
		keys++
	}
	assert.deepEqual(run(),base)
}
assert(attached&&keys)
console.log({attached,keys})
