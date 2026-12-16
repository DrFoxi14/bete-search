'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('twin-rim')
const root='data/int-results/',report=[]
const totals={pages:pages.length,main:0,found:0,falseHeads:0,correct:0,wrong:0,unverifiable:0}
for(const page of pages){
	const [old,next]=stages.map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input,r:input.relations}
	})
	const {r}=next,changes=r.signals.splice(old.r.signals.length)
	const n=changes.length,a=old.e,b=next.e
	const H=new Map(next.trace.heads),S=new Map(next.trace.stems)
	for(const [id,ref] of old.trace.heads)assert.equal(H.get(id),ref)
	assert.equal(H.size,old.trace.heads.length+n)
	assert.deepEqual({...next.trace,heads:old.trace.heads},old.trace)
	assert.deepEqual({...b,heads:a.heads,headStem:a.headStem,cond:a.cond},a)
	assert.equal(b.cond.heads.fp.length,a.cond.heads.fp.length)
	assert(b.cond.heads.tp>=a.cond.heads.tp&&b.cond.headStem.recalled>=a.cond.headStem.recalled)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const expected=structuredClone(a.heads),links=[...a.headStem.foundIds]
	for(const t of changes.reverse()){
		assert.equal(t.kind,'contururi-tangente')
		const {proof:c,before,heads:[id,other]}=t
		const shaft=byId.get(S.get(c.stem)),attached=byId.get(H.get(id)),independent=byId.get(H.get(other))
		assert.equal(shaft.cls,'stem')
		assert.equal(attached.cls,'noteheadHalf')
		assert.equal(independent.cls,'noteheadWhole')
		assert(attached.out.includes(shaft.id)&&shaft.in.includes(attached.id))
		assert(!independent.out.includes(shaft.id)&&!shaft.in.includes(independent.id))
		assert(expected.fn.some(h=>h.id===attached.id))
		expected.fn=expected.fn.filter(h=>h.id!==attached.id)
		expected.tpMain++
		expected.idsr++
		expected.fillConf.noteheadHalf.gol++
		links.push(attached.id+':'+shaft.id)
		const i=r.heads.findIndex(h=>h.id===other),j=r.stems.findIndex(s=>s.id===c.stem)
		const k=r.links.headStem.findIndex(q=>q.headId===id)
		const h=r.heads.pop()
		assert(h.id===id&&h.hypothesis&&h.duration===null&&h.hollow)
		assert(r.heads[i].hypothesis&&r.heads[i].duration===null&&r.heads[i].hollow)
		assert.deepEqual(h.stems,[c.stem])
		assert.deepEqual(r.heads[i].stems,[])
		assert.deepEqual(r.stems[j].heads,[id])
		assert.equal(r.links.headStem[k].stemId,c.stem)
		r.heads[i]=before.head
		r.stems[j]=before.stem
		r.links.headStem[k]=before.link
		for(const [index,record] of before.records)r.unexplained[index]=record
		report.push({page,attached:attached.id,independent:independent.id,stem:shaft.id})
	}
	assert.deepEqual(next.input,old.input)
	assert.deepEqual(b.heads,expected)
	assert.deepEqual({...b.headStem,foundIds:b.headStem.foundIds.slice().sort(),wrongEx:[]},
		{...a.headStem,foundIds:links.sort(),wrongEx:[],wrong:a.headStem.wrong-n,recalled:a.headStem.recalled+n,
			ok:a.headStem.ok+n,bothFound:a.headStem.bothFound+n})
	totals.main+=b.heads.gtMain
	totals.found+=b.heads.tpMain
	totals.falseHeads+=b.heads.fp.length
	totals.correct+=b.headStem.recalled
	totals.wrong+=b.headStem.wrong
	totals.unverifiable+=b.headStem.unverifiable
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({totals,report},null,2))
console.log(totals,report)
