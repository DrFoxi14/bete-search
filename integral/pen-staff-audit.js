'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {index}=require('./cross-index')
const {compile}=require('./score-system')
const {candidates}=require('./pen-staff')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const incidence=process.argv.includes('--pen-incidence')
const stages=incidence?['pen-staff','pen-incidence']:['pen-ledgers','pen-staff']
const totals=[{},{}],changes=[]
assert.equal(pages.length,15)
for(const page of pages){
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const [a,b]=stages.map((name,i)=>{
		const dir='integral-'+name,trace={},e=evalPage(page,root+dir,trace),input=read(dir+'/'+page)
		const heads=new Map(trace.heads),stems=new Map(trace.stems),correct=new Set(),wrong=new Set()
		for(const h of input.relations.heads){
			const n=byId.get(heads.get(h.id))
			if(!n)continue
			const target=n.out.filter(id=>byId.get(id)?.cls==='staff')
			const links=e.clefTruth.filter(s=>s.strict&&target.includes(s.gt))
			if(target.length!==1||links.length!==1)continue
			;(links[0].staff===h.staff?correct:wrong).add(h.id)
		}
		const counts={heads:e.heads.tpMain,falseHeads:e.heads.fp.length,headStem:e.headStem.recalled,
			wrongLinks:e.headStem.wrong,staffCorrect:correct.size,staffWrong:wrong.size}
		for(const [k,v] of Object.entries(counts))totals[i][k]=(totals[i][k]||0)+v
		return {input,e,heads,stems,correct,wrong}
	})
	const r=b.input.relations,old=a.input.relations
	const added=r.signals.slice(old.signals.length)
	if(!added.length){
		assert.deepEqual(a.input,b.input)
		continue
	}
	assert.deepEqual(a.input.res,b.input.res)
	assert.deepEqual(old.staves,r.staves)
	assert.deepEqual(old.signals,r.signals.slice(0,old.signals.length))
	assert(!b.input.brain)
	for(const [id,n] of a.heads)assert.equal(b.heads.get(id),n)
	for(const id of a.correct)assert(b.correct.has(id))
	for(const id of b.wrong)assert(a.wrong.has(id))
	for(const id of a.e.headStem.foundIds)assert(b.e.headStem.foundIds.includes(id))
	assert(b.e.headStem.wrong<=a.e.headStem.wrong)
	assert(b.e.heads.fp.length<=a.e.heads.fp.length)
	assert.deepEqual(a.stems,b.stems)
	for(const k of ['beams','bars','stems','stemBeam','flags','ledgers'])assert.deepEqual(a.e[k],b.e[k],k)
	if(incidence){
		const {options}=require('./pen-incidence')
		assert.deepEqual(options(old),added.map(t=>t.proof))
		assert(!options(r).length)
		const model=compile(b.input)
		for(const {kind,proof:p,prior} of added){
			assert.equal(kind,'lectură-incidență')
			assert.equal(p.assumption,'no-cross-staff')
			assert(p.conditional)
			assert.deepEqual(prior.stem,old.stems.find(s=>s.id===p.stem))
			for(const id of p.staves)assert(model.open.some(q=>q.reason==='staff-choice'&&q.staff===id&&q.ref===p.stem))
			for(const h of prior.heads){
				assert.deepEqual(h,old.heads.find(q=>q.id===h.id))
				if(h.staff===p.staff)continue
				const selected=r.heads.find(q=>q.id===h.id)
				assert(selected.hypothesis&&selected.duration===null&&selected.pos===undefined)
				assert.equal(selected.staff,p.staff)
				changes.push({page,stem:p.stem,head:h.id,from:h.staff??null,to:p.staff,
					target:b.heads.get(h.id)??null,verified:b.correct.has(h.id)})
			}
		}
		const uncertain=structuredClone(old)
		for(const t of uncertain.signals)if(t.kind==='portativ-ambiguu'&&t.incidence?.rows?.length){
			const other=t.staves.find(i=>i!==t.incidence.rows[0][0])
			t.incidence.rows.push([other,0])
		}
		assert(!options(uncertain).length)
		continue
	}
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),ctx=index(a.input)
	const model=compile(b.input)
	for(const {kind,proof:p,prior} of added){
		assert.equal(kind,'lectură-portativ')
		const h=r.heads.find(q=>q.id===p.head),s=r.stems.find(q=>q.id===p.stem)
		assert(b.correct.has(p.head))
		assert.equal(h.staff,s.staff)
		assert(byId.get(b.heads.get(h.id)).out.includes(b.stems.get(s.id)))
		assert.deepEqual(prior.head,old.heads.find(q=>q.id===h.id))
		assert.deepEqual(prior.stem,old.stems.find(q=>q.id===s.id))
		assert.deepEqual(prior.link,old.links.headStem.find(q=>q.headId===h.id&&q.stemId===s.id))
		assert(h.hypothesis&&h.duration===null&&h.pos===undefined)
		for(const staff of [prior.head.staff,p.staff])assert(model.open.some(o=>o.reason==='ledger-contact'&&o.ref===s.id&&o.staff===staff))
		const blank={...im,v:im.v.slice()}
		const last=ctx.g.edges.find(e=>e.id===p.route.at(-1))
		for(const [x,y] of last.points)blank.v[Math.round(x)+Math.round(y)*im.width]=0
		assert(!candidates(ctx,blank).some(q=>q.stem===s.id))
		if(p.anchor){
			const paper=ctx.g.faces.find(f=>f.id===p.anchor.id)
			const filled={...im,v:im.v.slice()}
			for(const [y,l,u] of paper.runs)filled.v.fill(1,y*im.width+l,y*im.width+u+1)
			assert(!candidates(ctx,filled).find(q=>q.stem===s.id)?.anchor)
		}
		changes.push({page,head:h.id,stem:s.id,from:prior.head.staff,to:p.staff,
			target:b.heads.get(h.id),relocated:!!p.anchor,terminal:!!p.terminal})
	}
	for(const e of ctx.g.edges){
		e.points.reverse()
		;[e.a,e.b]=[e.b,e.a]
	}
	for(const l of ctx.res.lines)l.points.reverse()
	assert.deepEqual(candidates(ctx,im),added.map(t=>t.proof))
}
console.table(totals)
fs.writeFileSync(root+'integral-'+stages[1]+'/audit.json',JSON.stringify({totals,changes},null,'\t'))
