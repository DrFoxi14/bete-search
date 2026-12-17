'use strict'
// Nominal written values only. Excludes whole heads, which have no stem domain.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {duration}=require('./score-duration-reference')
const {resolve}=require('./score-system')
const root='data/int-results/',src=root+'integral-boundary-hook'
const records=[],components=[]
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
		const count=marks.filter(t=>t==='beam').length,d=marks.filter(t=>t==='augmentationDot').length
		const flag=Math.max(0,...marks.filter(t=>t.startsWith('flag')).map(t=>['flag8th','flag16th','flag32nd','flag64th'].findIndex(k=>t.startsWith(k))+1))
		const scale=1n<<BigInt(count+d+flag)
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
		// Equal nominal values may hide a flag substituted for a beam.
		// Compare all four observations on the same supported branch.
		const target={hollow:n.cls==='noteheadHalf',count,flag,d}
		const branches=v.retained.map(i=>v.choices[i]).filter(c=>c.reading!=='unassigned'&&(!c.heads||c.heads.includes(id)))
		const equivalent=branches.filter(c=>c.ticks*scale===expected)
		const differences=(equivalent.length?equivalent:branches).map(c=>Object.keys(target).filter(k=>c[k]!==target[k]))
		const minimal=differences.filter(a=>!differences.some(b=>b.length<a.length&&b.every(k=>a.includes(k))))
		const missing=[...new Set(minimal.map(a=>a.join('+')))].sort()
		const match=missing.includes('')
		const nominal=['unique','ambiguous'].includes(item.status)
		assert(!match||nominal)
		components.push({page,id,ref,stem:v.ref,target,nominal,match,missing:match?[]:missing})
	}
}
const counts=a=>a.reduce((r,t)=>{r[t.status]=(r[t.status]||0)+1;return r},{})
assert.equal(records.length,2446)
const stats=counts(records)
console.log(stats)
for(const page of pages)console.log(page,JSON.stringify(counts(records.filter(t=>t.page===page))))
fs.writeFileSync(root+'duration-inventory.json',JSON.stringify({stats,records},null,'\t'))

const failures=components.filter(t=>!t.match)
const causes={}
for(const t of failures){
	const key=t.missing.join(' or ')||'no note branch'
	causes[key]=(causes[key]||0)+1
}
assert.equal(components.length,records.length-(stats.whole||0)-(stats.unresolvedLink||0))
console.log({compared:components.length,failures:failures.length,equalDurationOnly:failures.filter(t=>t.nominal).length,causes})
fs.writeFileSync(root+'duration-components.json',JSON.stringify({causes,components},null,'\t'))
