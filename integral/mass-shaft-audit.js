'use strict'
const assert=require('assert/strict')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {index}=require('./cross-index')
const {stages,detect}=require('./beam-stages').select('mass-shaft-path')
const root='data/int-results/'
const read=s=>JSON.parse(require('fs').readFileSync(root+s+'.json','utf8'))
const [before,after]=stages.map(s=>read('rhythm-census-'+s))
let cuts=0
const report=[],counts=stages.map(()=>({found:0,false:0,links:0,wrong:0,unverified:0}))
for(const page of pages){
	const [a,b]=stages.map((s,i)=>{
		const dir=root+'integral-'+s,trace={},e=evalPage(page,dir,trace),c=counts[i]
		c.found+=e.beams.found
		c.false+=e.beams.fp.length
		c.links+=e.stemBeam.recalled
		c.wrong+=e.stemBeam.wrong
		c.unverified+=e.stemBeam.unverifiable
		return {trace,e,input:read('integral-'+s+'/'+page)}
	})
	const {relations:r}=b.input,old=a.input.relations
	const changes=r.signals.slice(old.signals.length)
	if(!changes.length){
		assert.deepEqual(a,b)
		continue
	}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const {graph:g}=a.input.res
	assert.deepEqual(a.trace,{...b.trace,beams:a.trace.beams})
	for(const [id,refs] of a.trace.beams)assert.deepEqual(new Map(b.trace.beams).get(id),refs)
	const {bars,coreFP,beams,stemBeam,cond,cannib}=b.e
	assert.deepEqual(a.e.bars.gtMissed.map(t=>t.id),bars.gtMissed.map(t=>t.id))
	assert.deepEqual(bars,{...a.e.bars,gtMissed:bars.gtMissed})
	assert.deepEqual(b.e,{...a.e,bars,beams,stemBeam,cond,coreFP,cannib})
	assert.deepEqual(cond,{...a.e.cond,beams:cond.beams,stemBeam:cond.stemBeam,cannib:cond.cannib})
	const ids=changes.map(q=>q.beamId)
	assert.deepEqual(coreFP,a.e.coreFP.filter(t=>t.kind!=='beam'||!ids.includes(t.id)))
	assert.deepEqual(beams.fp,a.e.beams.fp.filter(t=>!ids.includes(t.id)))
	assert.equal(beams.found,a.e.beams.found+ids.length)
	assert.equal(stemBeam.recalled,a.e.stemBeam.recalled+2*ids.length)
	assert.equal(stemBeam.unverifiable,a.e.stemBeam.unverifiable-2*ids.length)
	assert.equal(stemBeam.wrong,a.e.stemBeam.wrong)
	assert.deepEqual(stemBeam.beamCount,a.e.stemBeam.beamCount)
	for(const key of ['beams','stemBeam'])for(const i of a.e[key].foundIds)assert(b.e[key].foundIds.includes(i))
	for(const change of changes.reverse()){
		const {proof:p,previous,contacts,released}=change
		const refs=new Map(b.trace.beams).get(p.id)
		assert.equal(refs.length,1)
		const [ref]=refs,n=byId.get(ref)
		const points=b.input.res.lines.find(l=>l.id===p.line).points
		const hits=points.filter(([x,y])=>maskAt(n,Math.round(x),Math.round(y))).length
		assert(hits)
		const component=before.reference.find(t=>t.page===page&&t.beams.includes(ref))
		assert.deepEqual(component.absent.beams,[ref])
		const group=before.report.find(t=>t.page===page&&t.components.some(c=>c.includes(ref)))
		assert(!group.complete&&!component.complete)
		for(const i of previous.stems){
			const s=new Map(b.trace.stems).get(i)
			assert(stemBeam.foundIds.includes(s+':'+ref))
			assert(component.absent.sb.some(([j,k])=>j===s&&k===ref))
		}
		assert.equal(component.absent.sb.length,2)
		component.absent.sb=[]
		component.absent.beams=[]
		component.complete=group.complete=true
		before.sum.complete++
		report.push({page,ink:[{ref,hits,total:points.length}],stems:previous.stems.map(i=>new Map(b.trace.stems).get(i)),released})
		assert.equal(r.signals.pop(),change)
		r.beams[r.beams.findIndex(t=>t.id===p.id)]=previous
		for(const {field,i,beams} of contacts)r[field][i].touches.beams=beams
		r.unexplained=r.unexplained.filter(t=>!released.includes(t.id))
	}
	assert.deepEqual(b.input,a.input)
	const run=()=>detect(index(a.input),im)
	const base=run()
	assert.deepEqual(base,changes.reverse().map(c=>c.proof))
	g.edges.reverse()
	for(const e of g.edges){
		;[e.a,e.b]=[e.b,e.a]
		e.points.reverse()
	}
	assert.deepEqual(run(),base)
	for(const p of base){
		const reject=()=>assert(!run().some(t=>t.id===p.id))
		const [y,x]=g.masses[p.mass].runs[0]
		const pts=[...[...p.body,p.tail].map(id=>{
			const e=g.edges.find(t=>t.id===id)
			return e.points[Math.floor(e.points.length/2)]
		}),[x,y]]
		for(const [u,v] of pts){
			const k=Math.round(u)+im.width*Math.round(v),value=im.v[k]
			assert(value)
			im.v[k]=0
			reject()
			im.v[k]=value
			cuts++
		}
		old.symbols.push({edges:p.body})
		reject()
		old.symbols.pop()
	}
	assert.deepEqual(run(),base)
}
assert(cuts)
for(const k of ['sum','report','reference'])assert.deepEqual(after[k],before[k])
const result={counts,report,cuts,complete:after.sum.complete}
require('fs').writeFileSync(root+stages[1]+'.json',JSON.stringify(result,null,'\t'))
console.log(result)
