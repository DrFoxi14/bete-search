'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const rowDot=process.argv.includes('--pen-row-dot')
const flagged=rowDot||process.argv.includes('--pen-flag-pocket')
const pocket=process.argv.includes('--pen-flag-pocket')
const ringDot=process.argv.includes('--pen-ring-dot')
const twin=process.argv.includes('--pen-twin-face')
const rim=process.argv.includes('--pen-rim-shaft')
const {candidates,apply}=require(rowDot?'./pen-row-dot':pocket?'./pen-flag-pocket':ringDot?'./pen-ring-dot':twin?'./pen-twin-face':rim?'./pen-rim-shaft':'./pen-mass-fill')
const {voices}=require('./score-voice-identity')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const stages=rowDot?['pen-flag-pocket','pen-row-dot']:pocket?['pen-ring-dot','pen-flag-pocket']:ringDot?['pen-twin-face','pen-ring-dot']:twin?['pen-rim-shaft','pen-twin-face']:rim?['pen-mass-fill','pen-rim-shaft']:['pen-mass-ring','pen-mass-fill'],totals=[{},{}],found=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=stages.map((k,i)=>{
		const path=root+'integral-'+k,trace={flagLinks:[],ledgerIds:[]},e=evalPage(page,path,trace,{useInkPaths:true})
		const counts={ledgers:e.ledgers.found,ledgerFP:e.ledgers.fp.length,heads:e.heads.tpMain,headFP:e.heads.fp.length,stems:e.stems.found,stemFP:e.stems.fp.length,
			flags:e.flags.found,flagFP:e.flags.fp,dots:e.dots.found,dotFP:e.dots.fp,unverified:e.headStem.unverifiable}
		for(const [name,n] of Object.entries(counts))totals[i][name]=(totals[i][name]||0)+n
		const shared=read('score-'+k+'/'+page+'.shared')
		if(shared.length){
			const {vars}=read('score-'+k+'/'+page+'.fill')
			for(const group of shared)group.vars=group.vars.map(i=>[vars[i].kind,vars[i].ref,vars[i].choices])
		}
		return {trace,e,d:read('integral-'+k+'/'+page),ev:read('score-'+k+'/'+page+'.evidence'),shared}
	})
	assert.deepEqual(a.shared,b.shared)
	if(twin){
		for(const [id,ref] of a.trace.stems)assert.equal(new Map(b.trace.stems).get(id),ref)
		for(const key of ['heads','beams','flagLinks','ledgerIds'])assert.deepEqual(a.trace[key],b.trace[key])
	}else assert.deepEqual(a.trace,b.trace)
	for(const k of ['bars','beams','ledgers','flags'])assert.deepEqual(a.e[k],b.e[k])
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a.d,im)
	const isolated=rowDot?proofs.length:ringDot?proofs.filter(p=>p.kind==='masă').length:0
	for(const k of ['hyp','tp','found'])assert.equal(a.e.dots[k]+isolated,b.e.dots[k])
	assert.equal(a.e.dots.fp,b.e.dots.fp)
	assert.deepEqual(a.e.dots.fpSrc,b.e.dots.fpSrc)
	const added=proofs.filter(p=>p.replacement).length
	const expected=structuredClone(a.e.stemBeam)
	expected.beamCount.n+=added
	expected.beamCount.exact+=added
	assert.deepEqual(expected,b.e.stemBeam)
	for(const id of a.e.headStem.foundIds)assert(b.e.headStem.foundIds.includes(id))
	assert.equal(a.e.headStem.recalled+added,b.e.headStem.recalled)
	assert.equal(a.e.headStem.wrong,b.e.headStem.wrong)
	assert.equal(a.e.headStem.unverifiable,b.e.headStem.unverifiable+(rim?proofs.length:added))
	assert.deepEqual(a.e.stems.fp.filter(t=>!proofs.some(p=>(rim||p.replacement)&&p.stem===t.id)),b.e.stems.fp)
	const {byId}=require('../tools/muscima/mung').parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const [old,next]=stages.map(k=>voices(k,page))
	for(const [i,t] of old.sides.entries()){
		const q=next.sides[i]
		assert.deepEqual(q.events,t.events)
		assert.deepEqual(q.ids,t.ids)
		for(const option of t.options)assert(q.options.some(o=>JSON.stringify(o)===JSON.stringify(option)))
	}
	for(const p of proofs){
		for(const id of p.contour||p.edges||[]){
			const v=im.v.slice()
			for(const [x,y] of a.d.res.graph.edges[id].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.d,{...im,v}).some(q=>q.head===p.head&&(q.contour||q.edges).includes(id)))
		}
		const head=byId.get(new Map(b.trace.heads).get(p.head)),stem=new Map(b.trace.stems).get(p.keep??p.stem)
		assert.equal(head.cls,flagged?'noteheadFull':'noteheadHalf')
		if(pocket){
			assert(b.trace.flagLinks.some(([id,f,k])=>id===p.stem&&head.out.includes(f)&&k===p.flags))
			for(const face of p.faces){
				const [y,x]=a.d.res.graph.faces[face].runs[0],v=im.v.slice()
				v[y*im.width+x]=1
				assert(!candidates(a.d,{...im,v}).some(q=>q.head===p.head))
			}
		}
		assert(head.out.includes(stem))
		const dots=head.out.filter(i=>byId.get(i).cls==='augmentationDot').length
		if(rowDot)assert(b.trace.flagLinks.some(([id,f,k])=>id===p.stem&&head.out.includes(f)&&k===1))
		if(ringDot||rowDot){
			const {maskAt}=require('../tools/muscima/mung')
			assert.equal(dots,1)
			const target=head.out.map(i=>byId.get(i)).find(t=>t.cls==='augmentationDot')
			assert(maskAt(target,Math.round(p.x),Math.round(p.y)))
			const v=im.v.slice()
			v[Math.round(p.x)+im.width*Math.round(p.y)]=0
			assert(!candidates(a.d,{...im,v}).some(q=>q.head===p.head))
		}
		const fits=o=>o.hollow===!flagged&&o.d===dots&&o.flag===(rowDot?1:pocket?p.flags:0)&&!o.count&&o.reading!=='unassigned'
		assert(!a.ev.find(t=>t.stem===(p.keep??p.stem)).options.some(fits))
		const event=b.ev.find(t=>t.stem===(p.keep??p.stem))
		assert(event.options.some(fits))
		if(pocket)for(const o of event.options){
			if(o.hollow)assert.equal(o.flag,0)
			else{
				assert.equal(o.flag,p.flags)
				assert.deepEqual(o.revise,[p.head])
			}
		}
		assert.equal(event.duration,null)
		apply(a.d,p)
		assert.equal(a.d.relations.heads.find(h=>h.id===p.head).duration,null)
		found.push([page,head.id,stem,dots])
	}
	if(proofs.length&&a.d.brain){
		assert(!a.d.priorBrain)
		a.d.priorBrain=a.d.brain
		delete a.d.brain
	}
	assert.deepEqual(a.d,b.d)
	for(const t of a.ev){
		if(rim&&proofs.some(p=>p.stem===t.stem)){
			const retired=read('score-'+stages[1]+'/'+page+'.retired')
			assert(retired.some(q=>q.event.stem===t.stem&&JSON.stringify(q.event)===JSON.stringify(t)))
			continue
		}
		const u=b.ev.find(q=>q.stem===t.stem)
		for(const o of t.options)assert(u.options.some(q=>['count','d','flag','hollow','reading'].every(k=>o[k]===q[k])))
	}
}
console.log({totals,found})
