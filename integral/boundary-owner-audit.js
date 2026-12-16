'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {index}=require('./cross-index')
const {stages,name,detect}=require('./beam-stages').select('clef-spines')
const root='data/int-results/'
const read=s=>JSON.parse(fs.readFileSync(root+s+'.json','utf8'))
const report=[],counts=stages.map(()=>({found:0,gt:0,fp:0}))
let cuts=0
for(const page of pages){
	const [a,b]=stages.map((s,i)=>{
		const dir=root+'integral-'+s,trace={},e=evalPage(page,dir,trace),c=counts[i]
		c.found+=e.bars.found
		c.gt+=e.bars.gt
		c.fp+=e.bars.fp.length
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
	const retired=changes.map(q=>q.proof.bar)
	const x=a.e,y=b.e
	assert.deepEqual(a.trace,b.trace)
	assert.deepEqual(y.bars,{...x.bars,idsr:x.bars.idsr-changes.length,fp:x.bars.fp.filter(t=>!retired.includes(t.id))})
	assert.equal(y.bars.fp.length,x.bars.fp.length-changes.length)
	assert.deepEqual(y.coreFP,x.coreFP.filter(t=>t.kind!=='bar'||!retired.includes(t.id)))
	assert.deepEqual(y.cond.bars,{...x.cond.bars,idsr:x.cond.bars.idsr-changes.length})
	assert.deepEqual(y.cond,{...x.cond,bars:y.cond.bars,cannib:y.cond.cannib})
	assert.deepEqual(y,{...x,bars:y.bars,coreFP:y.coreFP,cannib:y.cannib,cond:y.cond})
	const targets=x.bars.fp.filter(t=>retired.includes(t.id)).map(t=>t.gt)
	const keep=t=>!targets.includes(t.id)
	assert.deepEqual(x.cannib.filter(keep),y.cannib.filter(keep))
	const check=ids=>assert(!(ids||[]).some(i=>retired.includes(i)))
	for(const c of r.columns){
		check(c.between)
		for(const m of c.measures)check(m.bars)
	}
	for(const t of r.groups)check(t.bars)
	for(const t of r.signals){
		check(t.between)
		for(const u of t.bars||[]){check(u.bars);check(u.units?.flat())}
	}
	for(const field of ['unexplained','residual','disagree'])for(const t of r[field]){
		check(t.touches?.barlines)
		for(const m of t.measures||[]){check(m.bars);check(m.crosses)}
	}
	const ctx=index(a.input),im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(a.input),im),base=run()
	assert.deepEqual(base,changes.map(t=>t.proof))
	for(const change of changes.reverse()){
		const {proof:p,before}=change
		const ref=x.bars.fp.find(t=>t.id===p.bar).gt,n=byId.get(ref)
		const staff=x.clefTruth.find(s=>s.staff===p.staff)
		const hit=([x,y])=>maskAt(n,Math.round(x),Math.round(y))
		if(name==='shaft-continuation'){
			assert.equal(n.cls,'stem')
			assert.equal(new Map(a.trace.stems).get(p.stem),ref)
			const slot=r.stems.findIndex(s=>s.id===p.stem)
			assert.deepEqual(r.stems[slot],{...before.stem,lineIds:[...before.stem.lineIds,p.line],
				hypothesis:true,continuation:{edges:p.edges,start:p.start,joint:p.joint,head:null}})
			const edges=p.edges.map(i=>ctx.g.edges.find(e=>e.id===i))
			let v=p.start
			const pts=[]
			for(const e of edges){
				assert(e.a===v||e.b===v)
				v=e.a===v?e.b:e.a
				assert(e.points.some(hit))
				pts.push(...e.points)
			}
			assert.deepEqual([ctx.g.nodes[v].x,ctx.g.nodes[v].y],before.stem.freePoint)
			assert(r.signals.some(t=>t.kind==='punte-deschisă'&&t.stems.includes(p.stem)))
			report.push({page,ref,staff:p.staff,bar:p.bar,hits:pts.filter(hit).length,total:pts.length,columns:p.columns})
			r.stems[slot]=before.stem
		}else{
			assert(staff.strict&&n.out.includes(staff.gt)&&n.cls==='cClef')
			assert.equal(before.symbol.kind,'cheie-do')
			const slot=r.symbols.findIndex(s=>s.id===p.symbol)
			assert.deepEqual(r.symbols[slot],{...before.symbol,edges:[...before.symbol.edges,...p.body],spine:{line:p.line,hypothesis:true}})
			const pts=ctx.raw.get(p.line).points
			assert(pts.some(hit))
			assert(before.symbol.edges.some(i=>ctx.g.edges.find(e=>e.id===i).points.some(hit)))
			report.push({page,ref,staff:p.staff,bar:p.bar,hits:pts.filter(hit).length,total:pts.length,columns:p.columns})
			r.symbols[slot]=before.symbol
		}
		assert.equal(r.signals.pop(),change)
		for(const {key,i,value} of before.records)r[key][i]=value
		r.barlines.splice(before.index,0,before.bar)
		for(const [i,t] of before.columns)r.columns.splice(i,0,t)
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
		const reject=()=>assert(!run().some(t=>t.bar===p.bar))
		for(const id of p.edges){
			const e=ctx.g.edges.find(t=>t.id===id)
			const [x,y]=e.points[Math.floor(e.points.length/2)].map(Math.round)
			const k=y*im.width+x,value=im.v[k]
			assert(value)
			im.v[k]=0
			reject()
			im.v[k]=value
			cuts++
		}
		if(name==='shaft-continuation'){
			const s=old.stems.find(t=>t.id===p.stem)
			s.heads.push(-1)
			reject()
			s.heads.pop()
			const edge=ctx.g.edges.find(e=>e.id===p.edges.at(-1))
			ctx.g.edges.push({...edge,id:-1})
			reject()
			ctx.g.edges.pop()
		}else{
			const c=old.symbols.find(s=>s.id===p.symbol)
			c.kind='cheie-fa'
			reject()
			c.kind='cheie-do'
		}
		old.stems.push({id:-1,lineIds:[p.line],beams:[],heads:[]})
		reject()
		old.stems.pop()
	}
	assert.deepEqual(run(),base)
}
const [prior,next]=stages.map(s=>read('rhythm-census-'+s))
for(const k of ['sum','report','reference'])assert.deepEqual(next[k],prior[k])
assert(report.length&&cuts)
const result={counts,report,cuts}
fs.writeFileSync(root+name+'.json',JSON.stringify(result,null,'\t'))
console.log(result)
