'use strict'
// Nominal written values only. Excludes whole heads, which have no stem domain.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {duration}=require('./score-duration-reference')
const {resolve}=require('./score-system')
const root='data/int-results/',src=root+'integral-gap-dot'
const records=[]
for(const page of pages){
	const input=JSON.parse(fs.readFileSync(src+'/'+page+'.json'))
	const model=resolve(input,true,true)
	assert(!model.reconstructed)
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const trace={}
	evalPage(page,src,trace,{useInkPaths:true})
	const stems=new Map(trace.stems)
	for(const [id,ref] of trace.heads){
		const n=gt.byId.get(ref)
		if(!/^notehead(Full|Half|Whole)$/.test(n.cls))continue
		const vars=model.vars.filter(v=>v.kind==='stem'&&v.heads.includes(id))
		const linked=vars.filter(v=>n.out.includes(stems.get(v.ref)))
		const item={page,id,ref,stems:vars.map(v=>v.ref)}
		records.push(item)
		if(n.cls==='noteheadWhole'){item.status='whole';continue}
		if(linked.length!==1){item.status='unresolvedLink';continue}
		const [v]=linked
		const marks=n.out.map(i=>gt.byId.get(i).cls)
		const levels=marks.filter(t=>t==='beam'||t==='augmentationDot').length+
			Math.max(0,...marks.filter(t=>t.startsWith('flag')).map(t=>['flag8th','flag16th','flag32nd','flag64th'].findIndex(k=>t.startsWith(k))+1))
		const scale=1n<<BigInt(levels)
		const expected=duration(gt,n.id,model.unit*scale)
		const values=choices=>[...new Set(choices.map(c=>String(c.ticks*scale)))]
		const retained=values(v.retained.map(i=>v.choices[i]))
		const choices=values(v.choices)
		item.unit=String(model.unit*scale)
		item.expected=String(expected)
		item.retained=retained
		item.choices=choices
		item.open=model.open.filter(t=>t.ref===v.ref&&t.staff===v.staff).map(t=>t.reason)
		item.status=retained.includes(item.expected)?(retained.length===1?'unique':'ambiguous'):
			choices.includes(item.expected)?'excluded':'absent'
	}
}
const counts=a=>a.reduce((r,t)=>{r[t.status]=(r[t.status]||0)+1;return r},{})
assert.equal(records.length,2446)
const stats=counts(records)
console.log(stats)
for(const page of pages)console.log(page,JSON.stringify(counts(records.filter(t=>t.page===page))))
fs.writeFileSync(root+'duration-inventory.json',JSON.stringify({stats,records},null,'\t'))
