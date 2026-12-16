'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {index}=require('./cross-index')
const {stages,name,detect}=require('./beam-stages').select('boundary-loops')
const root='data/int-results/'
const read=s=>JSON.parse(fs.readFileSync(root+s+'.json','utf8'))
const report=[],counts=stages.map(()=>({}))
let cuts=0
for(const page of pages){
	const [a,b]=stages.map((s,i)=>{
		const dir=root+'integral-'+s,trace={},e=evalPage(page,dir,trace),c=counts[i]
		for(const [k,n] of Object.entries({heads:e.heads.tpMain,headFP:e.heads.fp.length,stems:e.stems.found,
			stemFP:e.stems.fp.length,links:e.headStem.recalled,wrong:e.headStem.wrong,unverified:e.headStem.unverifiable}))
			c[k]=(c[k]||0)+n
		return {trace,e,input:read('integral-'+s+'/'+page),rhythm:read('integral-rhythm-'+s+'/'+page)}
	})
	assert.deepEqual(a.rhythm,b.rhythm)
	assert.deepEqual(a.trace,b.trace)
	const {relations:r}=b.input,old=a.input.relations
	const changes=r.staffSignals.slice(old.staffSignals.length)
	if(!changes.length){
		assert.deepEqual(a,b)
		continue
	}
	const x=a.e,y=b.e
	const ctx=index(a.input),im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(ctx,im),base=run()
	assert.deepEqual(base,changes.map(t=>t.proof))
	for(const {proof:p} of changes){
		const head=x.heads.fp.find(t=>t.id===p.head),stem=x.stems.fp.find(t=>t.id===p.stem)
		assert(head&&stem)
		report.push({page,head,stem,proof:p})
		assert(!r.links.headStem.some(t=>t.headId===p.head||t.stemId===p.stem))
		for(const t of [...r.signals,...r.staffSignals,...r.disagree,...r.unexplained]){
			assert(!t.stems?.includes(p.stem)&&!t.touches?.stems?.includes(p.stem)&&!t.competingStems?.includes(p.stem))
			assert(!t.stemContacts?.some(s=>s.stem===p.stem))
		}
		for(const [kind,id] of [['heads',p.head],['stems',p.stem]]){
			x[kind].fp=x[kind].fp.filter(t=>t.id!==id)
			x[kind].idsr--
			x.cond[kind].idsr--
			assert.equal(x.cond[kind].fp.length,y.cond[kind].fp.length+1)
			x.cond[kind].fp=y.cond[kind].fp
		}
		x.coreFP=x.coreFP.filter(t=>t.kind!=='stem'||t.id!==p.stem)
		x.headStem.unverifiable--
		x.headStem.idsr--
		x.staves.signals.push('buclă-la-limită')
	}
	for(const [i,t] of x.cannib.entries()){
		const q=y.cannib[i]
		assert.equal(t.id,q.id)
		if(t.cat!==q.cat)assert(t.cat==='mâncat'&&report.some(v=>v.page===page&&v.head.gt===t.id))
	}
	for(const k of Object.keys(x.cond.cannib))assert(y.cond.cannib[k].eaten<=x.cond.cannib[k].eaten)
	assert.deepEqual(y,{...x,cannib:y.cannib,cond:{...x.cond,cannib:y.cond.cannib}})
	for(const {before} of [...changes].reverse()){
		r.staffSignals.pop()
		for(const {key,i,value} of before.records)r[key][i]=value
		for(const key of ['heads','stems','headStem']){
			const [i,t]=before[key]
			;(key==='headStem'?r.links[key]:r[key]).splice(i,0,t)
		}
	}
	assert.deepEqual(b.input,a.input)
	for(const e of ctx.g.edges){
		const v=e.a
		e.a=e.b
		e.b=v
		e.points.reverse()
	}
	assert.deepEqual(run(),base)
	for(const p of base){
		const reject=()=>assert(!run().some(t=>t.stem===p.stem))
		for(const id of [...p.cycle,...p.route]){
			const e=ctx.g.edges.find(t=>t.id===id)
			const [x,y]=e.points[Math.floor(e.points.length/2)].map(Math.round)
			const k=y*im.width+x,value=im.v[k]
			assert(value)
			im.v[k]=0
			reject()
			im.v[k]=value
			cuts++
		}
		old.symbols.push({edges:p.cycle})
		reject()
		old.symbols.pop()
		old.links.headStem.push({stemId:p.stem,headId:-1})
		reject()
		old.links.headStem.pop()
		assert.deepEqual(run(),base)
	}
}
assert.deepEqual(...stages.map(s=>read('rhythm-census-'+s)))
assert(report.length&&cuts)
const result={counts,report,cuts}
fs.writeFileSync(root+name+'.json',JSON.stringify(result,null,'\t'))
console.log({counts,cuts})
