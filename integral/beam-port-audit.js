'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {check}=require('./beam-domains-oracle')
const {suffix}=require('./rhythm-input')
const root='data/int-results/',dir=root+'integral'+(suffix||'-flag-conflicts')
const totals={groups:0,uniqueCounts:0,unanimous:0,newConsensus:0,ambiguous:0}
const report=[]
for(const page of pages){
	const {relations:r,res:{graph:g}}=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
	const {beamDomains,inkDomains}=JSON.parse(fs.readFileSync(root+'integral-rhythm'+(suffix||'-flag-conflicts')+'/'+page+'.json','utf8'))
	assert.equal(beamDomains.length,inkDomains.length)
	if(!inkDomains.length)continue
	const trace={}
	evalPage(page,dir,trace)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const H=new Map(trace.heads),S=new Map(trace.stems),B=new Map(trace.beams)
	for(const [i,d] of inkDomains.entries()){
		const old=beamDomains[i],reference=[],proofs=[]
		assert.deepEqual(d.members,old.members)
		const sites=d.members.map(id=>{
			const s=r.stems.find(t=>t.id===id)
			return {id,counts:[s.beamCount,...(s.alternatives||[]).flatMap(a=>a.beamCount==null?[]:[a.beamCount])]}
		})
		check(sites,d.beams,d,d.paths.map(p=>p.beam))
		for(const p of d.paths){
			const refs=B.get(p.beam)
			assert.equal(refs.length,1)
			const n=byId.get(refs[0])
			const owners=n.in.flatMap(i=>byId.get(i).out.filter(j=>byId.get(j).cls==='stem'))
			assert.deepEqual(new Set(owners),new Set(p.ports.map(q=>S.get(q.stem))))
			const points=p.exclusive.flatMap(id=>g.edges.find(e=>e.id===id).points)
			const hits=points.map(pt=>pt.map(Math.round)).filter(([x,y])=>n.left<=x&&x<n.left+n.w&&n.top<=y&&y<n.top+n.h&&n.mask[x-n.left+(y-n.top)*n.w]).length
			assert(hits)
			proofs.push({beam:n.id,hits,total:points.length})
		}
		totals.groups++
		if(d.solutions.length===1)totals.uniqueCounts++
		for(const [j,t] of d.events.entries()){
			const prev=old.events[j]
			assert.equal(prev.stem,t.stem)
			assert(t.counts.length&&t.counts.every(k=>prev.counts.includes(k)))
			const counts=t.heads.map(h=>byId.get(H.get(h)).out.filter(i=>byId.get(i).cls==='beam').length)
			assert(counts.length&&counts.every(k=>k===counts[0]))
			reference.push(counts[0])
			assert.equal(t.duration,null)
			if(t.counts.length===1){
				assert.equal(t.baseQuarter,'1/'+(1n<<BigInt(counts[0])))
				totals.unanimous++
				if(prev.baseQuarter===null)totals.newConsensus++
			}else{
				assert.equal(t.baseQuarter,null)
				totals.ambiguous++
			}
		}
		assert(d.solutions.some(q=>q.counts.every((k,j)=>k===reference[j])))
		if(proofs.length)report.push({page,members:d.members,proofs,reference})
	}
}
assert(totals.newConsensus&&totals.ambiguous)
fs.writeFileSync(root+'beam-port-audit'+suffix+'.json',JSON.stringify({totals,report},null,2))
console.log(totals,report.flatMap(t=>t.proofs))
