'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {review,sealed}=require('./contact-position')
const root='data/int-results/',src=root+'integral-chord-contacts'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
const totals={pages:0,main:0,small:0,covered:0,unique:0,prior:0,gained:0,stale:0,
	unmatched:0,unmatchedUnique:0,ledger:0,ledgerUnique:0,staffConflict:0,
	pairs:0,comparable:0,ordered:0,exact:0,bands:{ink:0,paper:0,small:0,unmatched:0,opened:0},continuations:0,cuts:0}
const reports=[]
for(const page of pages){
	const input=read(src+'/'+page),before=JSON.stringify(input),g=input.res.graph
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),ink=im.v.slice()
	const saved=read(root+'score-pen-row-contact/'+page+'.review')
	const current=review(input,im)
	assert.deepEqual(current,saved.contactPosition)
	assert(current.conditional&&!current.reconstructed)
	const trace={},ev=evalPage(page,src,trace),mapping=new Map(trace.heads)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const positions=new Map(),cuts=[],changes=[]
	for(const h of input.relations.heads){
		const t=current.heads.find(p=>p.head===h.id),single=t?.indices.length===1
		const old=saved.position.heads.find(p=>p.head===h.id&&p.staff===h.staff)
		const n=byId.get(mapping.get(h.id))
		if(t)assert(t.staff===h.staff&&t.unassigned)
		if(t?.band){
			const {row,kind,sides,face}=t.band
			assert.deepEqual(t.indices,[row*2,row*2+1,row*2+2])
			assert(!t.support.length&&!t.space)
			const u=h.x*input.relations.frame.d[0]+h.y*input.relations.frame.d[1]
			assert(sides.every(([l,r])=>l.u<u&&u<r.u))
			if(!n)totals.bands.unmatched++
			if(kind==='paper'){
				const f=g.faces.find(f=>f.id===face)
				assert(sealed(f,im))
				const [y,x]=f.runs[0],k=y*im.width+x-1
				const opened={...im,v:im.v.slice()}
				assert(opened.v[k])
				opened.v[k]=0
				assert(!sealed(f,opened))
				totals.bands.opened++
			}
		}
		if(!n){
			totals.unmatched++
			if(single)totals.unmatchedUnique++
			continue
		}
		const st=ev.clefTruth.find(s=>s.staff===h.staff&&s.strict&&n.out.includes(s.gt))
		if(!st){totals.staffConflict++;continue}
		const cells=byId.get(st.gt).out.map(i=>byId.get(i))
		const index=cls=>cells.filter(p=>p.cls===cls).sort((a,b)=>a.top-b.top).findIndex(p=>n.out.includes(p.id))
		const row=index('staffLine'),space=index('staffSpace')
		if(row===-1&&space===-1){
			totals.ledger++
			if(single)totals.ledgerUnique++
			continue
		}
		const truth=row!==-1?row*2:space*2-1
		positions.set(h.id,truth)
		totals[n.cls.endsWith('Small')?'small':'main']++
		if(t?.band){
			totals.bands[t.band.kind]++
			if(n.cls.endsWith('Small'))totals.bands.small++
		}
		if(t){
			totals.covered++
			assert(t.indices.includes(truth),page+'/'+h.id)
		}
		if(old?.indices.length===1){
			if(old.indices[0]===truth){
				totals.prior++
				assert(single,page+'/lost/'+h.id)
			}else{
				totals.stale++
				changes.push({head:h.id,prior:old.indices,now:t?.indices||[],truth})
			}
		}
		if(!single)continue
		totals.unique++
		if(h.source==='chord-row-continuation')totals.continuations++
		if(old?.indices.length===1)continue
		totals.gained++
		assert(t.space)
		changes.push({head:h.id,prior:old?.indices||[],now:t.indices,truth})
		const {mass,branch}=t.space
		const pts=mass!==undefined?g.masses[mass].runs.map(([y,x])=>[x,y]):g.edges[branch].points
		cuts.push({id:h.id,pts})
	}
	for(const q of current.chords){
		totals.pairs++
		const [a,b]=q.heads.map(i=>positions.get(i))
		if(a===undefined||b===undefined)continue
		totals.comparable++
		assert(q.deltas.includes(a-b))
		if(q.deltas.every(d=>d<0)||q.deltas.every(d=>d>0))totals.ordered++
		if(q.deltas.length===1)totals.exact++
	}
	if(cuts.length){
		const copy={...im,v:im.v.slice()}
		for(const {pts} of cuts)for(const [x,y] of pts)copy.v[Math.round(y)*im.width+Math.round(x)]=0
		const reduced=review(input,copy)
		for(const {id} of cuts){
			assert(!reduced.heads.some(t=>t.head===id&&t.indices.length===1))
			totals.cuts++
		}
	}
	assert.equal(JSON.stringify(input),before)
	assert.deepEqual(im.v,ink)
	totals.pages++
	reports.push({page,changes})
}
assert.equal(totals.prior+totals.gained,totals.unique)
assert.equal(totals.pages,pages.length)
fs.writeFileSync(root+'contact-position.json',JSON.stringify({totals,reports}))
console.log(totals)
