'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const {suffix}=require('./rhythm-input')
const root='data/int-results/',dir=root+'integral'+(suffix||'-flag-conflicts')
const totals={groups:0,uniqueCounts:0,events:0,unanimous:0,narrowed:0,unsupported:0,ambiguous:0}
const report=[]
for(const page of pages){
	const {relations:r}=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
	const {groups,beamDomains}=JSON.parse(fs.readFileSync(root+'integral-rhythm'+(suffix||'-flag-conflicts')+'/'+page+'.json','utf8'))
	const expected=groups.filter(g=>g.issues.length===1&&g.issues[0]==='competing-count')
	assert.deepEqual(beamDomains.map(t=>t.members),expected.map(g=>g.members))
	const trace={},e=evalPage(page,dir,trace)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const H=new Map(trace.heads),S=new Map(trace.stems),B=new Map(trace.beams)
	for(const [i,t] of beamDomains.entries()){
		assert(!expected[i].events.length)
		const sites=t.members.map(id=>{
			const s=r.stems.find(q=>q.id===id)
			return {id,counts:[s.beamCount,...(s.alternatives||[]).flatMap(a=>a.beamCount==null?[]:[a.beamCount])]}
		})
		require('./beam-domains-oracle').check(sites,t.beams,t)
		const targets=t.events.flatMap(v=>v.heads.map(h=>({head:H.get(h),stem:S.get(v.stem)})))
		const components=connected(byId,targets)
		assert.equal(components.length,1)
		assert(status(components[0],r,{trace,e}).complete)
		const reference=[]
		totals.groups++
		if(t.solutions.length===1)totals.uniqueCounts++
		for(const v of t.events){
			const s=r.stems.find(q=>q.id===v.stem)
			const refs=s.beams.flatMap(b=>B.get(b))
			for(const h of v.heads){
				const n=byId.get(H.get(h))
				assert.equal(n.cls,'noteheadFull')
				assert(n.out.includes(S.get(v.stem)))
				assert(!n.out.some(j=>byId.get(j).cls.startsWith('flag')))
				assert.deepEqual(new Set(refs),new Set(n.out.filter(j=>byId.get(j).cls==='beam')))
			}
			reference.push(refs.length)
			assert(v.counts.includes(refs.length))
			assert.equal(v.duration,null)
			totals.events++
			totals.unsupported+=v.unsupported.length
			if(v.counts.length===1){
				assert.equal(v.baseQuarter,'1/'+(1n<<BigInt(refs.length)))
				totals.unanimous++
				if(v.unsupported.length)totals.narrowed++
			}else{
				assert.equal(v.baseQuarter,null)
				totals.ambiguous++
			}
		}
		assert(t.solutions.some(q=>q.counts.every((k,j)=>k===reference[j])))
		report.push({page,members:t.members,reference,ways:t.ways,solutions:t.solutions,events:t.events})
	}
}
assert(totals.narrowed&&totals.ambiguous)
fs.writeFileSync(root+'beam-domains'+suffix+'.json',JSON.stringify({totals,report},null,2))
console.log(totals)
