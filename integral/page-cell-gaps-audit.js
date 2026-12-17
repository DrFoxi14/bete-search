'use strict'
// Evaluation only. Compare the observed query to two counterfactuals:
// isolated owner on the original staff, then the joint span of all
// cells backed by the same reference mark. Never feed these to review.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {decode,rim}=require('./ink-paper-circuits')
const {search}=require('./paper-chord-search')
const root='data/int-results/',dir=root+'integral-paired-tails'
const {reports,missingByClass}=require('../data/int-results/page-accidentals-review.json')
const totals={}
for(const page of pages){
	const {width:w}=decodeGray('data/muscima-pp/images/'+page+'.png')
	const {relations:r}=JSON.parse(fs.readFileSync(dir+'/'+page+'.json'))
	const {paperCircuits}=JSON.parse(fs.readFileSync(root+'score-pen-row-contact/'+page+'.review.json'))
	const {queries}=search(r,paperCircuits,w)
	const rims=paperCircuits.map(({loops})=>rim(decode(loops.find(t=>t.outer),w),w))
	const trace={}
	evalPage(page,dir,trace)
	const owners=new Map(trace.heads)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const {gaps}=reports.find(t=>t.page===page)
	for(const gap of gaps.filter(t=>t.code==='noMark')){
		const [mark,owner]=gap.key.split('/').map(Number),n=byId.get(mark)
		const c=totals[n.cls]??={noRim:0,retrieved:0,orderOrBar:0,split:0,other:0}
		const cells=paperCircuits.filter(({face})=>rims[face].every(k=>maskAt(n,k%w,Math.floor(k/w))))
		if(!cells.length){c.noRim++;continue}
		if(queries.some(q=>owners.get(q.head)===owner&&cells.some(t=>t.face===q.face))){c.retrieved++;continue}
		const heads=r.heads.filter(h=>owners.get(h.id)===owner)
		assert(heads.length)
		if(heads.some(h=>search({...r,heads:[h],barlines:[]},cells,w).queries.length)){
			c.orderOrBar++
			continue
		}
		const {d,n:normal}=r.frame
		const u=p=>d[0]*p.x+d[1]*p.y,v=p=>normal[0]*p.x+normal[1]*p.y
		const split=cells.length>1&&heads.some(h=>{
			const rows=r.staves.find(s=>s.id===h.staff)?.rows
			if(!rows||rows.length<2)return false
			const j=rows.findIndex(t=>t.a+t.b*u(h)>=v(h)),k=j<0?rows.length-1:Math.max(1,j)
			const a=rows[k-1],b=rows[k]
			const offset=p=>v(p)-a.a-a.b*u(p),space=p=>b.a-a.a+(b.b-a.b)*u(p)
			const sides=new Set()
			for(const t of cells){
				const path=decode(t.loops.find(l=>l.outer),w)
				for(const s of path.sides){
					const key=Math.floor(s/4),p={x:key%w,y:Math.floor(key/w)}
					sides.add(Math.sign(offset(p)*space(h)-offset(h)*space(p)))
				}
			}
			return sides.has(-1)&&sides.has(1)
		})
		c[split?'split':'other']++
	}
}
for(const [kind,c] of Object.entries(totals))assert.equal(Object.values(c).reduce((a,b)=>a+b),missingByClass[kind].noMark)
console.log(totals)
