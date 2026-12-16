'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const chain=process.argv.includes('--pen-prefix-chain')
const prefix=chain||process.argv.includes('--pen-prefix')
const cell=prefix||process.argv.includes('--pen-return-cell')
const [base,stage]=chain?['pen-prefix','pen-prefix-chain']:prefix?['pen-return-cell','pen-prefix']:cell?['pen-common','pen-return-cell']:['pen-lenses','pen-common']
const {candidates}=require('./'+stage)
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const totals=[{},{}],changes=[]
assert.equal(pages.length,15)
for(const page of pages){
	const {voices}=require("./score-voice-identity")
	const before=voices(base,page),after=voices(stage,page)
	const equal=require('node:util').isDeepStrictEqual
	for(const side of before.sides){
		const now=after.sides.find(t=>t.staff===side.staff&&equal(t.events,side.events)&&equal(t.bars,side.bars))
		assert(now)
		const indices=side.ids.map(id=>now.ids.findIndex(x=>equal(x,id)))
		for(const opt of side.options)assert(now.options.some(q=>equal(opt,{...q,picks:indices.map(i=>q.picks[i])})))
	}
	const [a,b]=[base,stage].map((name,i)=>{
		const dir=root+'integral-'+name
		const trace={},e=evalPage(page,dir,trace)
		const counts={stems:e.stems.found,falseStems:e.stems.fp.length,heads:e.heads.tpMain,falseHeads:e.heads.fp.length,headStem:e.headStem.recalled,beams:e.beams.found,falseBeams:e.beams.fp.length,stemBeam:e.stemBeam.recalled,
			wrong:e.stemBeam.wrong,unverified:e.stemBeam.unverifiable}
		for(const [k,v] of Object.entries(counts))totals[i][k]=(totals[i][k]||0)+v
		return {data:read('integral-'+name+'/'+page),e,trace}
	})
	const r=b.data.relations,old=a.data.relations
	const signals=r.signals.filter(t=>t.source===stage)
	const retired=read('score-'+stage+'/'+page+'.retired')
	const prior=read('score-'+base+'/'+page+'.evidence'),events=read('score-'+stage+'/'+page+'.evidence')
	for(const t of prior){
		const now=events.find(u=>u.stem===t.stem)
		if(!now){
			assert(retired.some(q=>equal(q.event,t)))
			continue
		}
		if(!cell&&now.priorAnchor?.symbol!==undefined){
			assert.deepEqual(now.priorAnchor.event,t)
			continue
		}
		for(const q of t.options)assert(now.options.some(o=>o.count===q.count&&o.flag===q.flag&&o.d===q.d&&o.hollow===q.hollow))
	}
	if(!signals.length){
		assert.deepEqual(a.data,b.data)
		continue
	}
	assert(!b.data.brain)
	assert.deepEqual(a.data.res,b.data.res)
	assert.deepEqual(old.staves,r.staves)
	assert.deepEqual(a.trace.stems,b.trace.stems)
	for(const [id,gt] of a.trace.heads)assert.equal(new Map(b.trace.heads).get(id),gt)
	for(const k of ['foundIds','gt','tp','found','stemOk','levelOk'])assert.deepEqual(a.e.flags[k],b.e.flags[k])
	assert(b.e.flags.fp<=a.e.flags.fp)
	for(const k of ['bars','ledgers'])assert.deepEqual(a.e[k],b.e[k],k)
	assert.deepEqual(a.e.beams.fp,b.e.beams.fp)
	for(const fp of b.e.heads.fp)assert(a.e.heads.fp.some(q=>equal(fp,q)))
	for(const k of ['headStem','stemBeam','beams']){
		for(const id of a.e[k].foundIds)assert(b.e[k].foundIds.includes(id))
		if(k!=='beams')for(const key of ['wrong','unverifiable'])assert(b.e[k][key]<=a.e[k][key])
	}
	assert.equal(b.e.heads.tpMain,a.e.heads.tpMain)
	assert.equal(a.e.heads.fp.length-b.e.heads.fp.length,cell?signals.flatMap(t=>t.prior.heads).length:signals.length)
	assert.equal(b.e.headStem.recalled-a.e.headStem.recalled,cell?0:signals.length)
	assert.equal(a.e.stems.found,b.e.stems.found)
	assert.equal(a.e.stems.fp.length-b.e.stems.fp.length,cell?signals.flatMap(t=>t.prior.stems).length:signals.length)
	for(const fp of b.e.stems.fp)assert(a.e.stems.fp.some(q=>equal(fp,q)))
	assert.deepEqual(a.e.beams,b.e.beams)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const model=read('score-'+stage+'/'+page+'.fill')
	for(const t of signals){
		assert(t.hypothesis)
		assert.equal(r.symbols.find(q=>q.id===t.symbol).kind,prefix?'bemol':'semn-nedecis')
		for(const staff of t.staves)assert(model.open.some(o=>o.reason==='unresolved-mark'&&o.staff===staff&&o.ref===t.symbol))
		if(cell){
			for(const h of t.prior.heads)assert.deepEqual(old.heads.find(q=>q.id===h.id),h)
			for(const stem of t.prior.stems)assert.deepEqual(old.stems.find(q=>q.id===stem.id),stem)
			if(prefix){
				const first=r.keyFragments.find(q=>q.members.some(m=>m.symbol===t.symbol))
				assert.equal(first.key,null)
				assert.equal(first.complete,null)
				assert.equal(first.members.length,chain?3:1)
				const {parse,maskAt}=require('../tools/muscima/mung')
				const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
				const matches=first.members.map(({symbol})=>{
					const sign=r.symbols.find(q=>q.id===symbol)
					assert.equal(sign.kind,'bemol')
					const samples=sign.edges.flatMap(k=>b.data.res.graph.edges[k].points)
					const hits=nodes.filter(n=>n.cls==='accidentalFlat'&&samples.filter(([x,y])=>maskAt(n,Math.round(x),Math.round(y))).length*2>samples.length)
					assert.equal(hits.length,1)
					return hits[0]
				})
				const ids=matches.map(n=>n.id)
				assert.equal(new Set(ids).size,first.members.length)
				assert(matches[0].in.some(i=>byId.get(i).cls==='keySignature'&&matches.every(n=>n.in.includes(i))))
				const fp=a.e.heads.fp.filter(h=>t.proof.heads.includes(h.id))
				assert.equal(fp.length,t.proof.heads.length)
				assert(fp.every(h=>h.src==='accidentalFlat'&&h.parent==='keySignature'&&ids.includes(h.gt)))
				const shafts=a.e.stems.fp.filter(s=>t.proof.stems.includes(s.id))
				assert.equal(shafts.length,t.proof.stems.length)
				assert(shafts.every(s=>ids.includes(s.gt)))
				const previous=old.keyFragments
				old.keyFragments=previous.filter(q=>!t.proof.peers.includes(q.staff))
				assert(!candidates(a.data,im).some(q=>q.staff===t.staff))
				old.keyFragments=previous
			}
			for(const f of t.proof.faces||[]){
				const [y,x]=a.data.res.graph.faces.find(q=>q.id===f).runs[0]
				const offset=y*im.width+x
				assert.equal(im.v[offset],0)
				im.v[offset]=1
				if(t.proof.faces.length===1)assert(!candidates(a.data,im).some(q=>q.pivot===t.proof.pivot))
				im.v[offset]=0
			}
			changes.push({page,proof:t.proof})
			continue
		}
		const h=r.heads.find(h=>h.id===t.proof.head)
		assert.deepEqual(h.stems,t.stems)
		assert.equal(h.duration,null)
		for(const id of t.stems){
			const event=events.find(e=>e.stem===id)
			assert.deepEqual(event.heads,[h.id])
			assert.equal(event.duration,null)
		}
		assert.deepEqual(t.prior.stem,old.stems.find(s=>s.id===t.proof.mark.stem))
		assert.deepEqual(t.prior.head,old.heads.find(h=>h.id===t.proof.mark.head))
		changes.push({page,proof:t.proof})
	}
	for(const e of a.data.res.graph.edges){
		;[e.a,e.b]=[e.b,e.a]
		e.points.reverse()
	}
	assert.deepEqual(candidates(a.data,im),signals.map(t=>t.proof))
	for(const t of signals){
		const e=a.data.res.graph.edges[prefix?t.proof.direct[0]:(t.proof.paths||t.proof.routes)[1][0]]
		for(const [x,y] of e.points)im.v[Math.round(x)+Math.round(y)*im.width]=0
	}
	assert.deepEqual(candidates(a.data,im),[])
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
