'use strict'
// Evaluation only. Search runs before reading masks or matching heads.
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {decode,rim}=require('./ink-paper-circuits')
const assert=require('node:assert/strict')
const {search,fromPage}=require('./paper-chord-search')
const {cycle}=require('./accidental-cycle')
const root='data/int-results/',dir=root+'integral-opposed-tails'
const summary={},missing={},totals={queries:0,matched:0}
for(const page of pages){
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const {relations:r,res:{graph:g}}=JSON.parse(fs.readFileSync(dir+'/'+page+'.json'))
	const review=JSON.parse(fs.readFileSync(root+'score-pen-row-contact/'+page+'.review.json'))
	const graph=JSON.parse(fs.readFileSync(root+'integral-pen-row-contact/'+page+'.json'))
	const {paperCircuits}=review,w=im.width
	const result=fromPage({graph,review},im)
	assert.deepEqual(result,search(r,paperCircuits,w))
	const {queries}=result
	totals.queries+=queries.length
	const rings=paperCircuits.map(({loops})=>rim(decode(loops.find(t=>t.outer),w),w))
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const trace={}
	evalPage(page,dir,trace)
	const owners=new Map(trace.heads)
	const gaps=require('../data/int-results/page-accidentals-review.json').reports.find(t=>t.page===page).gaps
	const matched=new Set()
	for(const n of nodes){
		if(!/^(accidental|notehead|rest|beam$|[a-zA-Z]+Clef$)/.test(n.cls))continue
		const cells=[]
		for(const [i,ring] of rings.entries())if(ring.every(k=>maskAt(n,k%w,Math.floor(k/w))))cells.push(i)
		const c=summary[n.cls]??={total:0,closed:0,withoutLocal:0}
		c.total++
		const hit=i=>maskAt(n,Math.round(g.nodes[i].x),Math.round(g.nodes[i].y))
		const local=cells.some(i=>cycle(g.faces[i].boundary.edges.map(j=>g.edges[j]))?.rim.every(e=>hit(e.a)||hit(e.b)))
		if(cells.length){
			c.closed++
			if(!local)c.withoutLocal++
		}
		if(!n.cls.startsWith('accidental'))continue
		const relevant=queries.filter(q=>cells.includes(q.face)&&n.in.includes(owners.get(q.head))&&byId.get(owners.get(q.head)).out.includes(n.id))
		for(const q of relevant)matched.add(q)
		for(const gap of gaps.filter(t=>t.code==='noMark'&&t.key.startsWith(n.id+'/'))){
			const m=missing[n.cls]??={total:0,closed:0,retrieved:0,withoutLocal:0}
			m.total++
			if(cells.length)m.closed++
			if(relevant.some(q=>owners.get(q.head)===Number(gap.key.split('/')[1]))){
				m.retrieved++
				if(!local)m.withoutLocal++
			}
		}
	}
	totals.matched+=matched.size
}
console.log(summary,missing,totals)
