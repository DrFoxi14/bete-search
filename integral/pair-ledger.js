'use strict'
// Reference-only inventory. Edge recall uses the evaluator's assigned
// stem, which can differ from its independent stem coverage test.
const assert=require('assert/strict')
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected}=require('./group-audit')
const {overlap}=require('./cross-audit')
const {source,suffix}=require('./rhythm-input')
const report=[],sum={all:0,recalled:0,wrong:0,unverifiable:0,missing:{},beamed:{},beamedLinks:{},sharedFull:{},coverageDisagreement:0}
function add(dict,k){dict[k]=(dict[k]||0)+1}
for(const page of pages){
	const trace={},e=evalPage(page,source,trace)
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const heads=new Set(trace.heads.map(a=>a[1])),stems=new Set(trace.stems.map(a=>a[1]))
	const targets=nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.some(i=>byId.get(i).cls==='beam'))
	const groups=connected(byId,targets.map(n=>({head:n.id})))
	const links=JSON.parse(fs.readFileSync(source+'/'+page+'.json','utf8')).relations.links.headStem
	const headRef=new Map(trace.heads),stemRef=new Map(trace.stems)
	const missing=[]
	let all=0,recalled=0,both=0
	for(const n of nodes.filter(n=>['noteheadFull','noteheadHalf','noteheadWhole'].includes(n.cls))){
		for(const id of n.out.filter(i=>byId.get(i).cls==='stem')){
			const h=heads.has(n.id),s=stems.has(id)
			all++
			if(h&&s)both++
			if(e.headStem.foundIds.includes(n.id+':'+id)){
				assert(h&&s)
				recalled++
				continue
			}
			const group=groups.find(g=>g.heads.includes(n.id))
			const gap=h?(s?'link':'stem'):(s?'head':'both')
			const shared=overlap(n,byId.get(id))>0
			const covered=trace.stemIds.includes(id)
			const otherStems=group?.stems.filter(i=>i!==id&&stems.has(i))||[]
			add(sum.missing,gap)
			if(covered!==s)sum.coverageDisagreement++
			if(group){
				add(sum.beamed,gap)
				if(shared&&n.cls==='noteheadFull')add(sum.sharedFull,gap)
			}
			const record={head:n.id,kind:n.cls,stem:id,gap,shared,covered,beams:group?.beams||[],otherStems}
			if(group&&gap==='link'){
				const owners=links.filter(t=>headRef.get(t.headId)===n.id).map(t=>{
					const ref=stemRef.get(t.stemId)
					assert.notEqual(ref,id)
					const status=ref==null?'unmapped':n.out.includes(ref)?'valid':'wrong'
					return {head:t.headId,stem:t.stemId,ref:ref??null,status}
				})
				const key=[...new Set(owners.map(t=>t.status))].sort().join('+')||'unassigned'
				add(sum.beamedLinks,key)
				record.owners=owners
			}
			missing.push(record)
		}
	}
	assert.deepEqual([all,recalled,both],[e.headStem.gt,e.headStem.recalled,e.headStem.bothFound])
	sum.all+=all
	sum.recalled+=recalled
	sum.wrong+=e.headStem.wrong
	sum.unverifiable+=e.headStem.unverifiable
	report.push({page,missing})
}
assert.equal(Object.values(sum.beamedLinks).reduce((a,b)=>a+b,0),sum.beamed.link||0)
fs.writeFileSync('data/int-results/pair-ledger'+suffix+'.json',JSON.stringify({sum,report},null,2))
console.log(sum)
