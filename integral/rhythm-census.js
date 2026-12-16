'use strict'
// Audit only. Reapply the same projection to every group, including those
// unchanged from the baseline. Reference masks never reach the projection.
const assert=require('assert/strict')
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {index}=require('./cross-index')
const {closure}=require('./bridge-closure')
const {projection}=require('./rhythm-graph')
const {connected,status}=require('./group-audit')
const {solve}=require('./augmentation')
const {source,suffix}=require('./rhythm-input')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'))
const report=[],reference=[],losses={},beamLosses={},sum={pages:pages.length,reference:0,complete:0,groups:0,blocked:0,projected:0,unverified:0,
	verified:0,events:0,missing:0,dotted:0,ambiguous:0,conflicts:0,nonstandard:0,wrongValue:0}
for(const page of pages){
	const input=read(source+'/'+page+'.json'),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),closures=new Map()
	for(const t of r.signals){
		const proof=closure(ctx,im,t)
		if(proof)closures.set(t,proof)
	}
	const {groups}=projection({stems:[],beams:[]},r,closures)
	assert.equal(groups.length,r.beamGroups.length)
	const prior=read(root+'integral-rhythm'+suffix+'/'+page+'.json').groups
	const same=(a,b)=>a.members.join()===b.members.join()
	for(const {junctions,...a} of prior)assert.deepEqual(groups.find(b=>same(a,b)),a)
	const results=groups.map(g=>solve(g,r.signals))
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const trace={},e=evalPage(page,source,trace)
	const heads=new Map(trace.heads),stems=new Map(trace.stems)
	const refs=connected(byId,nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.some(i=>byId.get(i).cls==='beam')).map(h=>({head:h.id})))
	const components=refs.map(c=>{
		const verified=status(c,r,{trace,e})
		const absent={}
		for(const key of ['heads','stems','beams','hs','sb']){
			const found=new Set(verified[key].map(String))
			absent[key]=c[key].filter(i=>!found.has(String(i)))
		}
		const matching=groups.filter(g=>g.members.some(i=>c.stems.includes(stems.get(i))))
		if(!verified.complete){
			const types=Object.keys(absent).filter(k=>absent[k].length).join('/')||'all-mapped'
			losses[types]=(losses[types]||0)+1
			if(types==='beams/sb'){
				const degrees=absent.beams.map(i=>new Set(c.sb.filter(pair=>pair[1]===i).map(pair=>pair[0])).size)
				const size=degrees.every(d=>d===1)?'hooks':degrees.every(d=>d===c.stems.length)?'shared':'other'
				const key=(matching.length===1?'one':matching.length?'multiple':'none')+'/'+size
				beamLosses[key]=(beamLosses[key]||0)+1
			}
		}
		reference.push({page,beams:c.beams,heads:c.heads,stems:c.stems,complete:verified.complete,absent,
			matches:matching.map(g=>g.members),issues:[...new Set(matching.flatMap(g=>g.issues))].sort()})
		return {...c,complete:verified.complete}
	})
	sum.reference+=refs.length
	sum.complete+=components.filter(c=>c.complete).length
	for(const [i,g] of groups.entries()){
		sum.groups++
		const matches=components.filter(c=>g.members.some(j=>c.stems.includes(stems.get(j))))
		const valid=matches.length===1&&matches[0].complete
		const entry={page,members:g.members,prior:prior.some(a=>same(a,g)),issues:g.issues,warnings:g.warnings,
			complete:valid,components:matches.map(c=>c.beams),missing:[]}
		report.push(entry)
		if(!g.events.length){sum.blocked++;continue}
		sum.projected++
		const result=results[i]
		if(!valid){sum.unverified++;continue}
		if(result.reason){sum.conflicts++;entry.conflict=result.reason;continue}
		sum.verified++
		for(const v of result.events){
			sum.events++
			const owners=v.heads.map(i=>byId.get(heads.get(i)))
			const counts=owners.map(h=>h.out.filter(i=>byId.get(i).cls==='augmentationDot'&&byId.get(i).in.includes(h.id)).length)
			if(v.options.length>1)sum.ambiguous++
			if(counts.some(Boolean))sum.dotted++
			const classes=owners.map(h=>h.cls)
			const ordinary=classes.every(c=>c==='noteheadFull')
			const fits=v.options.some(o=>owners.every((h,j)=>{
				const beams=h.out.filter(i=>byId.get(i).cls==='beam').length
				const [n,d]=o.quarter.split('/').map(BigInt)
				return o.dots===counts[j]&&
					n*(1n<<BigInt(beams+o.dots))===d*((2n<<BigInt(o.dots))-1n)
			}))
			if(!ordinary)sum.nonstandard++
			if(!fits)sum.wrongValue++
			if(!ordinary||!fits){
				sum.missing++
				entry.missing.push({stem:v.stem,heads:v.heads,owners:owners.map(h=>h.id),counts,classes,fits,options:v.options})
			}
		}
	}
}
assert.equal(sum.complete,report.filter(g=>g.complete).length)
assert.equal(sum.groups,sum.blocked+sum.projected)
assert.equal(sum.projected,sum.unverified+sum.verified+sum.conflicts)
fs.writeFileSync(root+'rhythm-census'+suffix+'.json',JSON.stringify({sum,losses,beamLosses,reference,report},null,'\t'))
console.log({sum,losses,beamLosses})
