'use strict'
// Reference-only audit. No annotation is read by the detector.
const assert=require('assert/strict')
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {isolated}=require('./chord-dots')
const {name}=require('./beam-stages').select('sharp-ports')
const root='data/int-results/',dir=root+'integral-'+name
const duplicates=[]
const totals={pages:pages.length,dots:0,found:0,fp:0,strict:0},miss={},hits={},fpSources={},report=[]
for(const page of pages){
	const trace={},e=evalPage(page,dir,trace)
	const {relations:r,res:{graph:g}}=JSON.parse(fs.readFileSync(dir+'/'+page+'.json'))
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const signals=r.signals.filter(t=>t.kind==='punct-ambiguu')
	const refs=nodes.filter(n=>n.cls==='augmentationDot')
	for(const n of refs)for(const m of refs){
		if(m.id>=n.id||m.top!==n.top||m.left!==n.left||m.w!==n.w||m.h!==n.h)continue
		if(m.mask.every((v,i)=>v===n.mask[i]))duplicates.push({page,ids:[m.id,n.id],owners:[m.in,n.in]})
	}
	const heads=new Map(trace.heads)
	const masses=new Map(g.masses.map(m=>[m.id,m]))
	const overlap=(m,n)=>m.runs.some(([y,a,b])=>{
		if(y<n.top||y>=n.top+n.h)return false
		for(let x=Math.max(n.left,a);x<=b&&x<n.left+n.w;x++)if(n.mask[(y-n.top)*n.w+x-n.left])return true
		return false
	})
	totals.dots+=refs.length
	totals.found+=e.dots.found
	totals.fp+=e.dots.fp
	for(const [k,v] of Object.entries(e.dots.fpSrc))fpSources[k]=(fpSources[k]||0)+v
	for(const n of refs){
		const found=e.dots.foundIds.includes(n.id)
		const owners=n.in.map(i=>byId.get(i)).filter(t=>t.cls.startsWith('notehead')&&t.out.includes(n.id))
		const mapped=trace.heads.filter(([,id])=>owners.some(t=>t.id===id)).map(([i])=>i)
		const ms=g.masses.filter(m=>overlap(m,n))
		const candidates=signals.filter(t=>t.items?.some(q=>q.kind==='masă'&&ms.includes(masses.get(q.id))))
		const ownersOf=t=>(t.heads||[]).map(i=>heads.get(i))
		const exact=candidates.filter(t=>ownersOf(t).some(i=>owners.some(o=>o.id===i)))
		const support=!ms.length?'noMass':ms.some(m=>isolated(m,im))?'isolated':ms.some(m=>m.nodes.length)?'attached':'other'
		const relation=!owners.length?'noHeadRef':!mapped.length?'headMissing':!candidates.length?'noOverlap':
			!exact.length?'otherHead':exact.length===1&&candidates.length===1&&owners.length===1&&ownersOf(exact[0]).length===1?'unique':'multiple'
		const group=found?hits:miss,key=relation+'/'+support
		group[key]=(group[key]||0)+1
		report.push({page,id:n.id,found,support,relation,owners:owners.map(t=>t.id),mapped,masses:ms.map(m=>m.id),signals:candidates.map(t=>signals.indexOf(t))})
	}
	// Check the whole signal. Two dots need two distinct masses and two
	// distinct references. A mixed chord claim is not an individual proof.
	const local=report.filter(t=>t.page===page)
	for(const [i,s] of signals.entries()){
		const claims=local.filter(t=>t.signals.includes(i))
		const ids=s.items.filter(t=>t.kind==='masă').map(t=>t.id)
		if(ids.length!==s.dots||new Set(ids).size!==ids.length||claims.length!==ids.length)continue
		if(!claims.every(t=>t.relation==='unique'&&t.masses.filter(j=>ids.includes(j)).length===1))continue
		if(!ids.every(j=>claims.filter(t=>t.masses.includes(j)).length===1))continue
		for(const t of claims){
			assert(!t.strict)
			t.strict=true
			totals.strict++
		}
	}
}
assert.equal(report.length,totals.dots)
assert.equal(report.filter(t=>t.found).length,totals.found)
const summary={totals,hits,miss,fpSources,duplicates}
fs.writeFileSync(root+'dot-ownership-'+name+'.json',JSON.stringify({...summary,report},null,2))
console.log(summary)
