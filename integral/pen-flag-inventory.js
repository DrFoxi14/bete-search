'use strict'
// Evaluation only. Partition the missing reference marks by available
// anchors. Reference masks and graph identifiers never enter inference.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const dir='data/int-results/integral-pen-detached-conflict'
const records=[],counts={},evidence={}
const add=(obj,k)=>obj[k]=(obj[k]||0)+1
assert.equal(pages.length,15)
for(const page of pages){
	const {relations:r,res}=JSON.parse(fs.readFileSync(dir+'/'+page+'.json'))
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const trace={flagLinks:[]},a=evalPage(page,dir,trace,{useInkPaths:true})
	const found=new Set(a.flags.foundIds),before=records.length
	const links=new Set(a.headStem.foundIds)
	const flags=r.signals.filter(t=>t.kind==='steag-ambiguu')
	const items=new Set(flags.flatMap(t=>t.items.filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const strokes=r.unexplained.filter(u=>u.kind==='trăsătură'&&u.edges?.length)
	const samples=new Map(strokes.map(u=>[u.id,u.edges.flatMap(i=>res.graph.edges[i].points)]))
	for(const n of nodes.filter(n=>/^flag\d+th(Up|Down)$/.test(n.cls)&&!found.has(n.id))){
		const heads=n.in.map(k=>byId.get(k)).filter(q=>q.cls.startsWith('notehead'))
		const pairs=heads.flatMap(h=>h.out.map(k=>byId.get(k)).filter(q=>q.cls==='stem').map(s=>[h.id,s.id]))
		const H=trace.heads.filter(([,id])=>heads.some(h=>h.id===id)).map(([i])=>i)
		const S=trace.stems.filter(([,id])=>pairs.some(([,s])=>s===id)).map(([i])=>i)
		const paired=pairs.some(([h,s])=>links.has(h+':'+s))
		const status=!pairs.length?'no-reference-pair':paired?'linked':S.length?(H.length?'separate':'stem-only'):H.length?'head-only':'neither'
		const assigned=[],free=[],partial=[]
		for(const u of strokes){
			const ink=samples.get(u.id)
			const hits=ink.filter(([x,y])=>maskAt(n,Math.round(x),Math.round(y))).length
			if(!hits)continue
			if(hits===ink.length)(items.has(u.id)?assigned:free).push(u.id)
			else partial.push({id:u.id,hits,total:ink.length})
		}
		const support=free.length?'whole-outside-flag-proposals':assigned.length?'whole-in-flag-proposals':partial.length?'partial':'none'
		add(counts,status)
		add(evidence,support)
		records.push({page,id:n.id,kind:n.cls,pairs,H,S,status,support,free,assigned,partial})
	}
	assert.equal(records.length-before,a.flags.gt-a.flags.found)
}
fs.writeFileSync(dir+'/missing-flags.json',JSON.stringify({counts,evidence,records}))
console.log({counts,evidence,missing:records.length})
