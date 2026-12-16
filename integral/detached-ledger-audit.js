'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {index}=require('./cross-index')
const {stages,name,detect}=require('./beam-stages').select('detached-ledger')
const root='data/int-results/'
const read=s=>JSON.parse(fs.readFileSync(root+s+'.json','utf8'))
const report=[],counts=stages.map(()=>({}))
let cuts=0
for(const page of pages){
	const [a,b]=stages.map((s,i)=>{
		const dir=root+'integral-'+s,trace={},e=evalPage(page,dir,trace),c=counts[i]
		const {heads:h,headStem:l,ledgers:t}=e
		for(const [k,n] of Object.entries({stemCoverage:e.stems.found,stemTP:e.stems.tp,stemFP:e.stems.fp.length,heads:h.tpMain,headFP:h.fp.length,links:l.recalled,wrong:l.wrong,
			unverified:l.unverifiable,ledgers:t.found,total:t.gt,ledgerFP:t.fp.length}))c[k]=(c[k]||0)+n
		return {trace,e,input:read('integral-'+s+'/'+page),rhythm:read('integral-rhythm-'+s+'/'+page)}
	})
	assert.deepEqual(a.rhythm,b.rhythm)
	const {relations:r}=b.input,old=a.input.relations
	const changes=r.signals.slice(old.signals.length)
	if(!changes.length){
		assert.deepEqual(a,b)
		continue
	}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const x=a.e,y=b.e
	assert.deepEqual(b.trace,{...a.trace,stemIds:b.trace.stemIds,heads:b.trace.heads})
	const H=new Map(b.trace.heads),S=new Map(b.trace.stems)
	assert.deepEqual(new Set(b.trace.stemIds),new Set([...a.trace.stemIds,...changes.map(t=>S.get(t.proof.stem))]))
	for(const [id,value] of a.trace.heads)assert.equal(H.get(id),value)
	assert.equal(y.heads.tpMain,x.heads.tpMain+changes.length)
	assert.deepEqual(y.heads.fp,x.heads.fp)
	assert.equal(y.headStem.recalled,x.headStem.recalled+changes.length)
	assert.equal(y.headStem.wrong,x.headStem.wrong)
	assert.equal(y.headStem.unverifiable,x.headStem.unverifiable)
	for(const id of x.headStem.foundIds)assert(y.headStem.foundIds.includes(id))
	assert.equal(y.ledgers.found,x.ledgers.found+changes.length)
	assert.deepEqual(y.ledgers.fp,x.ledgers.fp)
	assert.deepEqual(y,{...x,stems:{...x.stems,found:x.stems.found+changes.length},heads:y.heads,headStem:y.headStem,ledgers:y.ledgers,cond:y.cond})
	assert.deepEqual(y.cond,{...x.cond,stems:{...x.cond.stems,found:x.cond.stems.found+changes.length},heads:y.cond.heads,headStem:y.cond.headStem,ledgers:y.cond.ledgers,fnWhy:y.cond.fnWhy})
	const ctx=index(a.input),im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(a.input),im),base=run()
	assert.deepEqual(base,changes.map(t=>t.proof))
	function ink(i,ref){
		const pts=ctx.raw.get(i).points
		const hits=pts.filter(([x,y])=>maskAt(byId.get(ref),Math.round(x),Math.round(y))).length
		assert(hits)
		return {ref,hits,total:pts.length}
	}
	for(const change of changes.reverse()){
		const {proof:p,before}=change
		const h=r.heads.pop(),stem=S.get(p.stem),head=H.get(h.id)
		assert.equal(change.heads[0],h.id)
		assert(h.duration===null&&h.hypothesis&&h.pos==null&&h.alternatives.some(t=>t.fill==='unresolved'))
		assert(byId.get(head).out.includes(stem))
		assert(y.headStem.foundIds.includes(head+':'+stem))
		const refs=byId.get(head).out.filter(i=>byId.get(i).cls==='legerLine')
		assert.equal(refs.length,1)
		report.push({page,stem,head:ink(p.head,head),ledger:ink(p.ledger,refs[0])})
		assert.deepEqual(r.links.headStem.pop(),{stemId:p.stem,headId:h.id,contact:'detached',hypothesis:true})
		const slot=r.stems.findIndex(s=>s.id===p.stem)
		const s=r.stems[slot],[first,last]=s.segments
		assert.deepEqual([first.x1,first.y1],s.headPoint)
		assert.deepEqual([first.x2,first.y2],[last.x1,last.y1])
		assert.deepEqual([last.x2,last.y2],before.stem.freePoint)
		assert.deepEqual(new Set(s.lineIds),new Set(before.stem.lineIds))
		assert.equal(r.stems[slot].detachedEnd,before.stem.continuation.start)
		r.stems[slot]=before.stem
		for(const u of [before.body,before.support]){
			const i=r.unexplained.findIndex(t=>t.id===u.id&&t.kind===u.kind)
			assert(r.unexplained[i].touches.heads.includes(h.id))
			r.unexplained[i]=u
		}
		assert.equal(r.signals.pop(),change)
	}
	assert.deepEqual(b.input,a.input)
	ctx.g.edges.reverse()
	for(const e of ctx.g.edges){
		const v=e.a
		e.a=e.b
		e.b=v
		e.points.reverse()
	}
	assert.deepEqual(run(),base)
	for(const p of base){
		const reject=()=>assert(!run().some(t=>t.stem===p.stem))
		for(const id of [...p.edges,...p.shaft]){
			const e=ctx.g.edges.find(t=>t.id===id)
			const [x,y]=e.points[Math.floor(e.points.length/2)].map(Math.round)
			const k=y*im.width+x,value=im.v[k]
			assert(value)
			im.v[k]=0
			reject()
			im.v[k]=value
			cuts++
		}
		old.symbols.push({edges:p.edges})
		reject()
		old.symbols.pop()
		const s=old.stems.find(t=>t.id===p.stem)
		old.stems.push({...s,id:-1})
		reject()
		old.stems.pop()
		assert.deepEqual(run(),base)
	}
}
const [prior,next]=stages.map(s=>read('rhythm-census-'+s))
for(const {page,head,stem} of report){
	for(const c of prior.reference.filter(t=>t.page===page&&t.heads.includes(head.ref))){
		c.absent.heads=c.absent.heads.filter(i=>i!==head.ref)
		c.absent.stems=c.absent.stems.filter(id=>id!==stem)
		c.absent.hs=c.absent.hs.filter(([h,s])=>h!==head.ref||s!==stem)
	}
}
for(const k of ['sum','report','reference'])assert.deepEqual(next[k],prior[k])
assert(report.length&&cuts)
const result={counts,report,cuts}
fs.writeFileSync(root+name+'.json',JSON.stringify(result,null,'\t'))
console.log(result)
