'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {stages,name}=require('./beam-stages').select('shaft-chord-branches')
const root='data/int-results/'
const read=s=>JSON.parse(fs.readFileSync(root+s+'.json','utf8'))
const report=[],counts=stages.map(()=>({}))
const sorted=a=>[...a].sort((a,b)=>a-b)
for(const page of pages){
	const [a,b]=stages.map((s,i)=>{
		const dir=root+'integral-'+s,trace={},e=evalPage(page,dir,trace),c=counts[i]
		const {heads:h,stems:t,headStem:l,bars:v,stemBeam:u}=e
		for(const [k,n] of Object.entries({heads:h.tpMain,headFP:h.fp.length,stems:t.found,totalStems:t.gt,stemFP:t.fp.length,
			links:l.recalled,wrong:l.wrong,unverified:l.unverifiable,bars:v.found,barFP:v.fp.length,beamLinks:u.recalled,
			beamWrong:u.wrong,beamUnverified:u.unverifiable,exact:u.beamCount.exact,badCount:u.beamCount.wrong}))c[k]=(c[k]||0)+n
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
	const n=changes.length,h=changes.flatMap(q=>q.heads).length
	const x=a.e,y=b.e
	for(const k of ['heads','stems','beams']){
		const mapped=new Map(b.trace[k])
		for(const [i,v] of a.trace[k])assert.deepEqual(mapped.get(i),v)
		assert.deepEqual(y[k].fp,x[k].fp)
	}
	for(const k of ['headStem','stemBeam']){
		assert.equal(y[k].wrong,x[k].wrong)
		assert.equal(y[k].unverifiable,x[k].unverifiable)
		for(const id of x[k].foundIds)assert(y[k].foundIds.includes(id))
	}
	assert.equal(y.heads.tpMain,x.heads.tpMain+h)
	assert.equal(y.stems.found,x.stems.found+n)
	assert.equal(y.headStem.recalled,x.headStem.recalled+h)
	assert.deepEqual(y.stemBeam,{...x.stemBeam,beamCount:{...x.stemBeam.beamCount,n:x.stemBeam.beamCount.n+n,exact:x.stemBeam.beamCount.exact+n}})
	assert.deepEqual(y.bars,{...x.bars,idsr:x.bars.idsr-n,fp:x.bars.fp.filter(t=>!retired.includes(t.id))})
	assert.equal(y.bars.fp.length,x.bars.fp.length-n)
	assert.deepEqual(y.coreFP,x.coreFP.filter(t=>t.kind!=='bar'||!retired.includes(t.id)))
	for(const k of Object.keys(x))if(!['heads','stems','headStem','stemBeam','bars','coreFP','cond'].includes(k))assert.deepEqual(x[k],y[k])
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
	const H=new Map(b.trace.heads),S=new Map(b.trace.stems)
	function ink(line,ref){
		const points=b.input.res.lines.find(l=>l.id===line).points
		const hits=points.filter(([x,y])=>maskAt(byId.get(ref),Math.round(x),Math.round(y))).length
		assert(hits)
		return {line,ref,hits,total:points.length}
	}
	for(const q of changes.reverse()){
		const {proof:p,before}=q
		assert.equal(q.kind,'bară-sau-acord')
		for(const {key,i,value} of before.records){
			if(key!=='signals'||value.kind!=='coloane-nealiniate'||value.reason!=='număr-diferit')continue
			const t=r.signals[i]
			const equal=new Set(t.bars.map(a=>a.units.length)).size===1
			assert.equal(t.kind,equal?'limite-contestate':'coloane-nealiniate')
			if(equal)assert(t.hypothesis&&t.reason==='bară-sau-acord')
		}
		const stem=S.get(q.stems[0]),heads=q.heads.map(i=>H.get(i))
		assert.equal(x.bars.fp.find(t=>t.id===p.bar).gt,stem)
		const owners=byId.get(stem).in.filter(i=>byId.get(i).cls.startsWith('notehead'))
		assert.deepEqual(sorted(heads),sorted(owners))
		for(const i of heads)assert(y.headStem.foundIds.includes(i+':'+stem))
		report.push({page,bar:p.bar,columns:p.columns,stem:ink(p.line,stem),heads:p.heads.map((t,i)=>ink(t.line,heads[i]))})
		assert.equal(r.signals.pop(),q)
		const s=r.stems.pop()
		assert.equal(s.id,q.stems[0])
		assert.deepEqual(s.heads,q.heads)
		for(const id of [...q.heads].reverse()){
			const t=r.heads.pop()
			assert.equal(t.id,id)
			assert(t.hypothesis&&t.duration===null&&t.pos==null&&t.alternatives.some(a=>a.fill==='unresolved'))
			assert.deepEqual(r.links.headStem.pop(),{stemId:s.id,headId:id,contact:'branch',hypothesis:true})
		}
		for(const {key,i,value} of before.records)r[key][i]=value
		r.barlines.splice(before.index,0,before.bar)
		for(const [i,c] of before.columns)r.columns.splice(i,0,c)
	}
	assert.deepEqual(b.input,a.input)
}
const [prior,next]=stages.map(s=>read('rhythm-census-'+s))
for(const k of ['sum','report','reference'])assert.deepEqual(next[k],prior[k])
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,'\t'))
console.log(counts)
