'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {profile,neighborhoods}=require('./page-writing-profile')
const root='data/int-results/',dir=root+'integral-opposed-tails'
const gaps={mass:0,neighborhood:0,free:0,other:0}
const totals={pages:0,queries:0,claims:0,cuts:0,rests:0,prior:0,retested:0,retrieved:0,wrong:0}
for(const page of pages){
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json'))
	const {relations:r,res:{graph:g}}=input
	const trial=profile(input,im)
	const review=JSON.parse(fs.readFileSync(root+'score-pen-row-contact/'+page+'.review.json'))
	assert.deepEqual(trial,review.writingProfile)
	assert(trial.conditional&&!trial.reconstructed)
	totals.pages++
	totals.queries+=trial.queries.length
	const {nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const metrics=evalPage(page,dir,{})
	const rests=nodes.filter(n=>n.cls==='rest8th')
	totals.rests+=rests.length
	const samples=q=>q.edges.map(i=>g.edges[i].points)
	const matches=q=>rests.filter(n=>q.edges.length&&samples(q).every(ps=>ps.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))))
	const known=r.symbols.filter(s=>s.kind==='pauză-optime')
	const seen=new Set(known.flatMap(s=>matches(s).map(n=>n.id)))
	assert.equal(seen.size,known.length)
	totals.prior+=seen.size
	for(const s of known){
		assert.equal(matches(s).length,1)
		assert(matches(s)[0].out.includes(metrics.clefTruth.find(t=>t.staff===s.staff)?.gt))
		totals.retested++
		const trial=profile(input,im,new Set([s.id]))
		for(const q of trial.claims.filter(q=>q.edges.length===s.edges.length&&q.edges.every(i=>s.edges.includes(i)))){
			assert(!q.sources.includes(s.id))
			if(q.kind===s.kind)totals.retrieved++
			else totals.wrong++
		}
	}
	for(const q of trial.claims){
		assert.equal(q.kind,'pauză-optime')
		const hits=matches(q)
		assert.equal(hits.length,1)
		const [n]=hits
		assert(!seen.has(n.id))
		seen.add(n.id)
		const staff=metrics.clefTruth.find(t=>t.staff===q.staff)
		assert(staff?.strict&&n.out.includes(staff.gt))
		const refs=q.sources.map(i=>r.symbols.find(s=>s.id===i))
		assert(refs.every(s=>s.kind===q.kind&&matches(s).length===1))
		assert.equal(new Set(refs.map(s=>matches(s)[0].id)).size,refs.length)
		const copy={...im,v:im.v.slice()}
		for(const ps of samples(q)){
			const [x,y]=ps[Math.floor(ps.length/2)],k=Math.round(y)*im.width+Math.round(x)
			assert(copy.v[k])
			copy.v[k]=0
			assert(!profile(input,copy).claims.some(t=>t.edges.some(i=>q.edges.includes(i))))
			copy.v[k]=im.v[k]
			totals.cuts++
		}
		console.log(page,n.id,q.staff,q.sources.length)
		totals.claims++
	}
	const pool=neighborhoods(input)
	for(const n of rests.filter(n=>!seen.has(n.id))){
		const hit=t=>maskAt(n,Math.round(t.x),Math.round(t.y))
		if(g.masses.some(hit))gaps.mass++
		else if(pool.some(q=>samples(q).every(ps=>ps.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y))))))gaps.neighborhood++
		else if(g.nodes.some(t=>t.kind==='end'&&hit(t)))gaps.free++
		else gaps.other++
	}
}
assert.equal(totals.prior+totals.claims+Object.values(gaps).reduce((a,b)=>a+b),totals.rests)
console.log(totals,gaps)
