'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const stage=process.argv.includes('--split-tip')?'pen-rest-split-tip':process.argv.includes('--ports')?'pen-flat-ports':process.argv.includes('--twins')?'pen-rest-twins':process.argv.includes('--loop')?'pen-row-loop':process.argv.includes('--echo')?'pen-row-echo':'pen-row-voices'
const {candidates,apply}=require('./'+stage)
const stages=require('./pen-flag-stages').pair(stage)
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const scores=k=>stages.map(stage=>read('score-'+stage+'/'+k))
const counts={notes:0,flags:0,rests:0,naturals:0,flats:0,marks:0,interruptions:0}
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=stages.map(k=>read('integral-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im)
	if(!proofs.length){
		assert.deepEqual(a,b)
		continue
	}
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const g=a.res.graph,model=scores(page+'.fill')[1]
	const hits=(n,i)=>g.edges[i].points.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))
	const [old,current]=scores(page+'.evidence')
	const removed=proofs.filter(p=>['natural','flat','mark'].includes(p.form))
	for(const t of old){
		const sign=removed.find(p=>p.stem===t.stem)
		if(sign){
			const sym=b.relations.signals.find(q=>q.source===stage&&q.proof.stem===sign.stem).symbol
			assert.deepEqual(scores(page+'.retired')[1].find(q=>q.symbol===sym)?.event,t)
			continue
		}
		const after=current.find(q=>q.stem===t.stem)
		for(const opt of t.options)assert(after.options.some(q=>['count','d','flag','hollow','reading','unlinked'].every(k=>q[k]===opt[k])))
	}
	const notes=proofs.filter(p=>p.form==='note'),flags=proofs.filter(p=>p.form==='flag')
	for(const useInkPaths of [true,false]){
		const traces=[{flagLinks:[]},{flagLinks:[]}]
		const [before,after]=stages.map((k,i)=>evalPage(page,root+'integral-'+k,traces[i],{useInkPaths}))
		for(const k of ['bars','dots','beams','ledgers'])assert.deepEqual(before[k],after[k])
		const expected=structuredClone(before.stemBeam)
		expected.beamCount.n+=notes.length
		expected.beamCount.exact+=notes.length
		assert.deepEqual(after.stemBeam,expected)
		for(const k of ['heads','stems']){
			for(const [id,n] of traces[0][k])assert.equal(new Map(traces[1][k]).get(id),n)
			assert.equal(after[k].fp.length,before[k].fp.length-removed.reduce((n,p)=>n+(k==='heads'&&p.form==='flat'?2:1),0))
		}
		for(const t of traces[0].flagLinks)assert(traces[1].flagLinks.some(q=>q.join()===t.join()))
		assert.equal(before.headStem.wrong,after.headStem.wrong)
		assert.equal(after.flags.fp,before.flags.fp)
		assert.equal(after.flags.found-before.flags.found,notes.length+flags.length)
		for(const p of proofs.filter(t=>t.form==='rest')){
			const refs=nodes.filter(n=>n.cls==='rest8th'&&p.edges.every(i=>hits(n,i)))
			assert.equal(refs.length,1)
			assert(after.clefTruth.some(q=>q.strict&&q.staff===p.staff&&refs[0].out.includes(q.gt)))
		}
		const H=new Map(traces[1].heads),S=new Map(traces[1].stems)
		for(const p of flags){
			const link=traces[1].flagLinks.find(q=>q[0]===p.stem)
			assert(link&&link[2]===1)
			const n=byId.get(H.get(p.head)),flag=byId.get(link[1])
			assert(n.out.includes(S.get(p.stem))&&n.out.includes(flag.id))
			assert(flag.cls.startsWith('flag8th'))
			assert([...p.edges,p.bridge].every(i=>hits(flag,i)))
			assert(p.paper.length&&p.paper.every(([x,y])=>!im.v[Math.round(y)*im.width+Math.round(x)]))
			const opts=current.find(q=>q.stem===p.stem).options
			assert(opts.some(t=>t.flag===1)&&opts.some(t=>t.flag===0))
		}
		for(const p of removed){
			assert((p.heads||[p.head]).every(i=>!H.has(i))&&!S.has(p.stem))
			if(p.form==='mark'){
				const labels=nodes.filter(n=>p.edges.every(i=>hits(n,i)))
				assert(labels.some(n=>/^(dynamicLetter|dynamicsText|otherText)/.test(n.cls)))
				assert(!labels.some(n=>/^(notehead|stem|rest)/.test(n.cls)))
				assert(model.assumptions.includes('outer-mark-as-non-event'))
				continue
			}
			const signs=nodes.filter(n=>n.cls===(p.form==='flat'?'accidentalFlat':'accidentalNatural')&&p.edges.every(i=>hits(n,i)))
			assert.equal(signs.length,1)
			assert(byId.get(H.get(p.target)).out.includes(signs[0].id))
			const sym=b.relations.signals.find(q=>q.source===stage&&q.proof.stem===p.stem).symbol
			const ctx=require('./pen-note-context').context(b).signs.find(q=>q.id===sym)
			assert.deepEqual(ctx.targets,[p.target])
			assert(ctx.unassigned)
			assert(model.assumptions.includes(p.form==='flat'?'shared-ports-as-flat':'row-loop-as-accidental'))
		}
		for(const p of notes){
			const t=b.relations.signals.find(t=>t.source===stage&&t.proof.shaft===p.shaft)
			const n=byId.get(H.get(t.heads[0])),stem=byId.get(S.get(t.stems[0]))
			const flag=byId.get(traces[1].flagLinks.find(q=>q[0]===t.stems[0])[1])
			assert(n.out.includes(stem.id)&&n.out.includes(flag.id))
			assert(flag.cls.startsWith('flag8th'))
			assert(p.arm.every(i=>hits(flag,i)))
			assert(p.edges.filter(i=>!p.arm.includes(i)&&!p.body?.includes(i)).every(i=>hits(stem,i)))
			if(p.body)assert(p.body.every(i=>hits(n,i)))
			const m=p.body?g.nodes[p.point]:g.masses[p.mass]
			assert(maskAt(n,Math.round(m.x),Math.round(m.y)))
			assert(p.paper.length&&p.paper.every(([x,y])=>!im.v[Math.round(y)*im.width+Math.round(x)]))
			assert(after.clefTruth.some(q=>q.strict&&q.staff===p.staff&&n.out.includes(q.gt)))
		}
	}
	for(const p of proofs){
		for(const i of [...p.edges,...(p.rowEdges||[]),...(p.bridge==null?[]:[p.bridge])]){
			const v=im.v.slice()
			for(const [x,y] of g.edges[i].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a,{...im,v}).some(t=>t.edges.includes(i)||t.bridge===i||t.rowEdges?.includes(i)))
			counts.interruptions++
		}
		apply(a,p)
		if(p.form==='rest'){
			const refs=nodes.filter(n=>/^(notehead|rest)/.test(n.cls)&&p.edges.every(i=>hits(n,i)))
			assert.equal(refs.length,1)
			assert.equal(refs[0].cls,'rest8th')
			const sym=a.relations.symbols.at(-1)
			const event=model.vars.find(t=>t.kind==='rest'&&t.ref===sym.id)
			assert.deepEqual(event.retained.map(i=>event.choices[i].reading),['rest','unassigned'])
			counts.rests++
		}else if(p.form==='natural')counts.naturals++
		else if(p.form==='flat')counts.flats++
		else if(p.form==='mark')counts.marks++
		else if(p.form==='flag')counts.flags++
		else counts.notes++
	}
	if(a.brain){
		a.priorBrain=a.brain
		delete a.brain
	}
	assert.deepEqual(a,b)
	assert.deepEqual(candidates(a,im),[])
}
for(const prefix of ['','system-bars-']){
	const [old,current]=scores(prefix+'local-audit')
	const key=t=>[t.page,t.staff,...t.bars].join('/')
	for(const k of ['local','parallel','uniform']){
		const hits=a=>new Set(a.reports.filter(t=>t[k].hit).map(key))
		const prior=hits(old),now=hits(current)
		for(const id of prior)assert(now.has(id),id)
		console.log(prefix,k,[...now].filter(t=>!prior.has(t)))
	}
}
console.log(counts)
