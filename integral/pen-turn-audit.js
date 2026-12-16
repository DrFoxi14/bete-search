'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {candidates:turns,apply}=require('./pen-turn')
const {candidates:hooks}=require('./pen-hook')
const ports=process.argv.includes('--pen-rest-ports')
const [base,stage]=ports?['pen-prefix-chain','pen-rest-ports']:['pen-chord','pen-turn']
function candidates(input,im){
	if(ports)return require('./pen-rest-ports').candidates(input,im)
	const first=turns(input,im)
	const view={res:input.res,relations:structuredClone(input.relations)}
	for(const p of first)apply(view.relations,p)
	return [...first,...hooks(view,im)]
}
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const totals=[{},{}],changes=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=[base,stage].map((name,i)=>{
		const dir=root+'integral-'+name
		const trace={},e=evalPage(page,dir,trace)
		const data=read('integral-'+name+'/'+page)
		const counts={eighthRests:data.relations.symbols.filter(t=>t.kind==='pauză-optime').length,quarterRests:data.relations.symbols.filter(t=>t.kind==='pauză-pătrime').length,stems:e.stems.found,falseStems:e.stems.fp.length,heads:e.heads.tpMain,falseHeads:e.heads.fp.length,headStem:e.headStem.recalled,beams:e.beams.found,falseBeams:e.beams.fp.length,stemBeam:e.stemBeam.recalled,
			wrong:e.headStem.wrong,unverified:e.headStem.unverifiable,falseFlags:e.flags.fp}
		for(const [k,v] of Object.entries(counts))totals[i][k]=(totals[i][k]||0)+v
		return {data,e,trace}
	})
	const r=b.data.relations,old=a.data.relations
	const added=r.signals.filter(t=>t.source===stage)
	if(ports)require("./pen-rest-voices").verify(page,base,stage,added)
	const prior=read('score-'+base+'/'+page+'.evidence'),events=read('score-'+stage+'/'+page+'.evidence')
	const archive=read('score-'+stage+'/'+page+'.retired')
	const retired=ports?archive.filter(q=>added.some(t=>t.symbol===q.symbol)):archive
	assert.equal(retired.length,added.length)
	for(const t of prior){
		const now=events.find(u=>u.stem===t.stem)
		if(!now){
			const change=added.find(u=>u.proof.stem===t.stem)
			assert(change)
			assert.deepEqual(retired.find(u=>u.symbol===change.symbol).event,t)
			continue
		}
		assert.deepEqual(t.priorAnchor,now.priorAnchor)
		for(const q of t.options)assert(now.options.some(o=>o.count===q.count&&o.flag===q.flag&&o.d===q.d&&o.hollow===q.hollow))
	}
	if(!added.length){
		assert.deepEqual(a.data,b.data)
		continue
	}
	assert(!b.data.brain)
	assert.deepEqual(a.data.res,b.data.res)
	assert.deepEqual(old.staves,r.staves)
	assert.deepEqual(a.trace.stems,b.trace.stems)
	for(const [id,gt] of a.trace.heads)assert.equal(new Map(b.trace.heads).get(id),gt)
	for(const k of ['bars','ledgers','beams','stemBeam','dots'])assert.deepEqual(a.e[k],b.e[k],k)
	assert.deepEqual(a.e.headStem.foundIds,b.e.headStem.foundIds)
	assert.deepEqual(a.trace.stemIds,b.trace.stemIds)
	for(const k of ['foundIds','tp','stemOk','levelOk'])assert.deepEqual(a.e.flags[k],b.e.flags[k])
	assert.equal(a.e.flags.fp-b.e.flags.fp,added.filter(t=>t.prior.flag).length)
	assert.equal(a.e.headStem.unverifiable-b.e.headStem.unverifiable,added.length)
	for(const [k,field] of [['heads','head'],['stems','stem']]){
		assert.deepEqual(a.e[k].fp.filter(t=>!added.some(u=>u.proof[field]===t.id)),b.e[k].fp)
	}
	const model=read('score-'+stage+'/'+page+'.fill')
	const active=m=>m.spans.filter(t=>!t.reasons.length).map(t=>[t.staves,t.bars])
	assert.deepEqual(active(model),active(read('score-'+base+'/'+page+'.fill')))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const {nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const inside=(n,[x,y])=>maskAt(n,Math.round(x),Math.round(y))
	assert.deepEqual(candidates(a.data,im),added.map(t=>t.proof))
	for(const {proof:p,prior:saved,symbol} of added){
		const prior=ports?{head:saved.heads[0],stem:saved.stems[0]}:saved
		const mark=r.symbols.find(t=>t.id===symbol)
		assert.equal(mark.duration,null)
		assert(mark.hypothesis&&mark.kind===(p.ports?'pauză-optime':'pauză-pătrime'))
		assert.deepEqual(prior.head,old.heads.find(t=>t.id===p.head))
		assert.deepEqual(prior.stem,old.stems.find(t=>t.id===p.stem))
		assert(!r.heads.some(h=>h.id===p.head)&&!r.stems.some(s=>s.id===p.stem))
		assert(!r.links.headStem.some(t=>t.stemId===p.stem||t.headId===p.head))
		for(const k of ['unexplained','residual','disagree'])assert(!(r[k]||[]).some(t=>
			t.touches?.heads?.includes(p.head)||t.touches?.stems?.includes(p.stem)||t.stemContacts?.some(z=>z.stem===p.stem)))
		const staff=b.e.clefTruth.find(q=>q.staff===mark.staff)
		assert(staff?.strict)
		const refs=nodes.filter(n=>n.cls.startsWith('rest')&&inside(n,[prior.head.x,prior.head.y]))
		assert.equal(refs.length,1)
		const [ref]=refs
		assert.equal(ref.cls,p.ports?'rest8th':'restQuarter')
		assert(ref.out.includes(staff.gt))
		assert(!changes.some(t=>t.page===page&&t.reference===ref.id))
		for(const k of ['heads','stems'])assert(a.e[k].fp.some(t=>t.id===p[k.slice(0,-1)]&&t.gt===ref.id))
		const events=model.vars.filter(v=>v.kind==='rest'&&v.ref===symbol)
		assert.equal(events.length,1)
		const [v]=events
		assert.equal(v.duration,null)
		const original=retired.find(t=>t.symbol===symbol).event
		assert.equal(v.choices.length,1+original.options.length)
		assert.equal(v.choices[0].reading,'rest')
		assert.equal(v.choices[0].count,ref.cls==='rest8th'?1:0)
		assert.deepEqual(v.retained,v.choices.map((_,i)=>i))
		for(const q of original.options)assert(v.choices.some(o=>o.reading==='note'&&o.stem===p.stem&&
			o.head===p.head&&o.count===q.count&&o.flag===q.flag&&o.hollow===q.hollow&&o.d===q.d))
		const id=model.vars.indexOf(v),component=model.components.find(c=>c.ids.includes(id))
		const options=component.support[component.ids.indexOf(id)]
		assert(!options.length||options.includes(0))
		let hits=0,shared=0
		for(const i of mark.edges){
			const points=a.data.res.graph.edges[i].points
			assert(points.some(pt=>inside(ref,pt)))
			for(const pt of points){
				if(inside(ref,pt))hits++
				else{
					assert(nodes.some(n=>n.cls==='staffLine'&&inside(n,pt)))
					shared++
				}
			}
			const v=im.v.slice()
			for(const [x,y] of points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.data,{...im,v}).some(q=>q.stem===p.stem))
		}
		changes.push({page,p,reference:ref.id,hits,shared,synchronizedOptions:options})
	}
	for(const e of a.data.res.graph.edges){
		;[e.a,e.b]=[e.b,e.a]
		e.points.reverse()
	}
	assert.deepEqual(candidates(a.data,im),added.map(t=>t.proof))
}
const subset=(after,before)=>{
	for(const t of after)assert(before.some(q=>q.page===t.page&&q.stem===t.stem),JSON.stringify(t))
}
const old=read('score-'+base+'/audit')
for(const [i,t] of read('score-'+stage+'/audit').entries())subset(t.errors,old[i].errors)
const a=read('score-'+base+'/evidence-audit'),b=read('score-'+stage+'/evidence-audit')
assert.equal(b.stats.excluded,0)
subset(b.absent,a.absent)
console.table(totals)
fs.writeFileSync(root+'integral-'+stage+'/audit.json',JSON.stringify({totals,changes},null,'\t'))
