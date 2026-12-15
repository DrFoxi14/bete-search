'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const root='data/int-results/'
const counts={keys:0,signs:0,sharps:0,fragments:0,matched:0,full:0,inside:0},report=[]
function inside(n,x,y){
	const u=Math.round(x)-n.left,v=Math.round(y)-n.top
	return u>=0&&u<n.w&&v>=0&&v<n.h&&n.mask[u+v*n.w]
}
for(const page of pages){
	const [old,next]=['accidental','key'].map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		return {trace,e,input:JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))}
	})
	assert.deepEqual(next.trace,old.trace)
	assert.deepEqual(next.e,old.e)
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const marks=nodes.filter(n=>n.cls.startsWith('accidental'))
	const {relations:r,res:{graph:g}}=next.input
	const {keyFragments,...prior}=r
	assert.deepEqual({...next.input,relations:prior},old.input)
	const keys=nodes.filter(n=>n.cls==='keySignature')
	const members=k=>k.out.map(i=>byId.get(i)).filter(n=>n.cls.startsWith('accidental')).sort((a,b)=>a.left-b.left)
	counts.keys+=keys.length
	counts.signs+=keys.flatMap(members).length
	counts.sharps+=keys.flatMap(members).filter(n=>n.cls==='accidentalSharp').length
	const used=new Set()
	for(const f of keyFragments){
		const staff=next.e.clefTruth.find(a=>a.staff===f.staff)
		assert(staff?.strict,page+' staff '+f.staff)
		assert(f.hypothesis&&f.key===null&&f.complete===null)
		const hits=f.members.map(t=>{
			const s=r.symbols.find(s=>s.id===t.symbol)
			assert(s.kind==='diez'&&s.staff===f.staff)
			assert(!r.links.accidentalHead.some(a=>a.symbol===s.id))
			const pts=g.edges.filter(e=>s.edges.includes(e.id)).flatMap(e=>e.points)
			const found=marks.filter(n=>pts.some(([x,y])=>inside(n,x,y)))
			assert.equal(found.length,1)
			const [n]=found
			assert.equal(n.cls,'accidentalSharp')
			assert(!used.has(n.id))
			used.add(n.id)
			assert(t.rim.every(i=>g.edges.find(e=>e.id===i).points.some(([x,y])=>inside(n,x,y))))
			const matched=pts.filter(([x,y])=>inside(n,x,y)).length
			if(matched===pts.length)counts.inside++
			return {symbol:s.id,id:n.id,matched,total:pts.length}
		})
		const matches=keys.filter(k=>k.out.includes(staff.gt)&&hits.every(h=>k.out.includes(h.id)&&byId.get(h.id).in.includes(k.id)))
		assert.equal(matches.length,1,page+' staff '+f.staff)
		const [key]=matches,truth=members(key).map(n=>n.id)
		assert.deepEqual(hits.map(h=>h.id),truth.slice(0,hits.length))
		counts.fragments++
		counts.matched+=hits.length
		if(hits.length===truth.length)counts.full++
		report.push({page,staff:f.staff,key:key.id,truth,hits})
	}
}
fs.writeFileSync(root+'key-report.json',JSON.stringify({counts,report},null,2))
console.log(counts)
