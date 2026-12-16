'use strict'
const fs=require('node:fs')
const {isDeepStrictEqual}=require('node:util')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const fork=process.argv.includes('--pen-quarter-fork')
const {candidates,apply}=require(fork?'./pen-quarter-fork':'./pen-group-review')
const voids=require('./pen-row-void')
const {pixels}=require('./gap-mass')
const {project}=require('./score-time-support')
const {compare}=require('./score-sequence-reference')
const {solveIntervals}=require('./score-time')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const stages=fork?['group-review','quarter-fork']:['flag-pair','group-review']
const [prior,dir]=stages.map(k=>'score-pen-'+k+'/')
const totals=[{},{}],reports=[],seen=new Set()
assert.equal(pages.length,15)
for(const page of pages){
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const [a,b]=stages.map((k,i)=>{
		const path='integral-pen-'+k,trace={flagLinks:[]},base='score-pen-'+k+'/'+page
		const e=evalPage(page,root+path,trace,{useInkPaths:true}),d=read(path+'/'+page)
		const m=read(base+'.fill'),v=read(base+'.voices')
		const checks=compare(d,trace,gt,m,v,read(base+'.ordered'))
		for(const [key,n] of Object.entries({heads:e.heads.tpMain,headFP:e.heads.fp.length,stems:e.stems.found,stemFP:e.stems.fp.length,
			links:e.headStem.recalled,wrong:e.headStem.wrong,dots:e.dots.found,dotFP:e.dots.fp,flags:e.flags.found,flagFP:e.flags.fp,beams:e.beams.found,beamFP:e.beams.fp.length,
			contacts:e.stemBeam.recalled,contactErrors:e.stemBeam.wrong,matchedSides:checks.filter(t=>t.matches.length).length}))
			totals[i][key]=(totals[i][key]||0)+n
		return {trace,e,d,m,v,checks}
	})
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),proofs=candidates(a.d,im)
	const projection=project(b.m,b.v)
	const count=kind=>proofs.filter(p=>p.kind===kind).length
	for(const k of ['bars','ledgers','flags',...(fork?['beams','dots']:['stems'])])assert.deepEqual(a.e[k],b.e[k])
	for(const k of ['heads','beams','stems']){
		const map=new Map(b.trace[k])
		for(const [id,gtId] of a.trace[k])assert.deepEqual(map.get(id),gtId)
	}
	assert.equal(b.e.heads.tpMain,a.e.heads.tpMain+count('head'))
	const retired=proofs.filter(p=>p.stem!=null&&fork)
	assert.equal(b.e.heads.fp.length,a.e.heads.fp.length-retired.length)
	assert.equal(b.e.stems.found,a.e.stems.found)
	assert.equal(b.e.stems.fp.length,a.e.stems.fp.length-retired.length)
	assert.equal(b.e.headStem.recalled,a.e.headStem.recalled+count('head'))
	assert.equal(b.e.headStem.wrong,a.e.headStem.wrong)
	assert.equal(b.e.stemBeam.wrong,a.e.stemBeam.wrong)
	assert.equal(b.e.stemBeam.recalled,a.e.stemBeam.recalled+count('branch'))
	assert.equal(b.e.beams.found,a.e.beams.found+count('branch'))
	assert.deepEqual(a.e.beams.fp,b.e.beams.fp)
	assert.equal(b.e.dots.fp,a.e.dots.fp)
	assert.equal(b.e.dots.found,a.e.dots.found+proofs.filter(p=>p.dot!=null).length)
	for(const p of proofs){
		const v=im.v.slice()
		for(const k of p.edges)for(const [x,y] of a.d.res.graph.edges[k].points)v[Math.round(y)*im.width+Math.round(x)]=0
		assert(!candidates(a.d,{...im,v}).some(t=>t.edges.some(i=>p.edges.includes(i))))
		if(fork||p.kind==='rest'){
			const hits=gt.nodes.filter(n=>n.cls.startsWith('rest')&&p.edges.every(k=>a.d.res.graph.edges[k].points.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))))
			assert.equal(hits.length,1)
			assert.equal(hits[0].cls,fork?'restQuarter':'rest8th')
		}
		if(p.kind==='head'){
			const h=b.d.relations.heads.find(q=>q.stems.includes(p.stem))
			const ref=gt.byId.get(new Map(b.trace.heads).get(h.id))
			assert.equal(ref.cls,'noteheadFull')
			assert(ref.out.includes(new Map(b.trace.stems).get(p.stem)))
			if(p.dot!=null){
				const m=a.d.res.graph.masses[p.dot]
				assert(ref.out.map(i=>gt.byId.get(i)).some(n=>n.cls==='augmentationDot'&&maskAt(n,Math.round(m.x),Math.round(m.y))))
			}
		}
	}
	for(const p of proofs)apply(a.d,p)
	const holes=fork?voids.candidates(a.d,im):[]
	for(const p of holes){
		const v=im.v.slice()
		for(const [x,y] of pixels(a.d.res.graph.masses[p.mass]))v[y*im.width+x]=0
		assert(!voids.candidates(a.d,{...im,v}).some(t=>t.mass===p.mass))
		const t=b.m.vars.find(t=>t.kind==='stem'&&t.ref===p.stem)
		assert.deepEqual(new Set(t.retained.map(i=>t.choices[i].hollow)),new Set([true,false]))
		console.log(page,p.head,gt.byId.get(new Map(b.trace.heads).get(p.head))?.cls)
		voids.apply(a.d,p)
	}
	if((proofs.length||holes.length)&&a.d.brain){
		assert(!a.d.priorBrain)
		a.d.priorBrain=a.d.brain
		delete a.d.brain
	}
	assert.deepEqual(a.d,b.d)
	for(const t of a.m.vars){
		const q=b.m.vars.find(u=>u.kind===t.kind&&u.ref===t.ref)
		if(t.kind==='stem'&&retired.some(p=>p.stem===t.ref)){
			const {symbol}=b.d.relations.signals.find(q=>q.source==='pen-quarter-fork'&&q.proof.stem===t.ref)
			const rest=b.m.vars.find(q=>q.kind==='rest'&&q.ref===symbol)
			assert.deepEqual(rest.retained.map(i=>rest.choices[i].reading),['rest','note'])
			assert.deepEqual(read(dir+page+'.retired').find(q=>q.source==='pen-group-review'&&q.symbol===symbol).event,
				read(prior+page+'.evidence').find(u=>u.stem===t.ref))
			continue
		}
		assert.equal(q.duration,t.duration)
		for(const i of t.retained){
			const choice=t.choices[i]
			if(q.retained.some(j=>isDeepStrictEqual(q.choices[j],choice)))continue
			const {revise,...supported}=choice
			assert(fork&&t.kind==='stem'&&revise?.length&&choice.hollow===false)
			assert(revise.every(id=>holes.some(p=>p.head===id&&p.stem===t.ref)))
			assert(q.retained.some(j=>isDeepStrictEqual(q.choices[j],supported)))
		}
	}
	for(const t of a.checks)for(const match of t.matches){
		const next=b.checks.find(q=>q.staff===t.staff&&q.bars.join()===t.bars.join())
		assert(next.matches.some(u=>u.staff===match.staff&&u.ids.join()===match.ids.join()&&u.ticks===match.ticks))
	}
	const joint=[]
	for(const [id,system] of b.v.systems.entries()){
		const active=b.checks.filter(t=>system.sides.includes(t.side)&&t.matches.length)
		if(!active.length)continue
		const chain=b.v.timeline.chains.find(c=>c.ids.includes(id))
		const sides=b.v.sides.map((s,i)=>{
			const check=active.find(t=>t.side===i)
			return check?{...s,options:check.matches.map(t=>s.options[t.option])}:s
		})
		const solutions=solveIntervals({...b.v,sides},chain.ids,chain.links)
		joint.push({bars:system.bars,staves:active.map(t=>t.staff),solutions:solutions.length})
	}
	if(proofs.length){
		console.log(page,joint)
		for(const p of proofs)assert(joint.some(t=>t.staves.includes(p.staff)&&t.solutions>0))
	}
	const trial=read(dir+page+'.joint')
	if(fork){
		for(const t of read(dir+page+'.across').results.filter(t=>t.unique)){
			const parts=t.witnesses[0].parts
			const ok=parts.every(p=>b.checks[p.index].matches.some(q=>q.option===p.readings[0].option))
			console.log('across',page,t.bars,ok)
		}
	}
	assert.equal(trial.reconstructed,false)
	for(const result of trial.results){
		const parts=result.unique?result.witnesses[0].parts:[]
		const matched=parts.filter(p=>b.checks[p.index].matches.some(q=>q.option===p.readings[0].option))
		if(fork)assert.equal(matched.length,parts.length)
		for(const part of matched){
			const reading=part.readings[0],match=b.checks[part.index].matches.find(q=>q.option===reading.option)
			assert.equal(match.ids.length,reading.events.length)
			let time=0n
			for(const [i,e] of reading.events.entries()){
				seen.add(page+'/'+match.ids[i])
				const n=gt.byId.get(match.ids[i]),marks=n.out.map(id=>gt.byId.get(id))
				const levels=marks.filter(t=>t.cls.startsWith('flag')).map(t=>['flag8th','flag16th','flag32nd','flag64th'].findIndex(c=>t.cls.startsWith(c))+1)
				const flags=Math.max(0,...levels),beams=marks.filter(t=>t.cls==='beam').length
				const dots=marks.filter(t=>t.cls==='augmentationDot').length
				const div=n.cls.startsWith('rest')?{restHalf:-1,restQuarter:0,rest8th:1,rest16th:2}[n.cls]:n.cls==='noteheadHalf'?-1:flags+beams
				assert.equal(e.flags,flags)
				assert.equal(e.beams,beams)
				assert.equal(e.dots,dots)
				assert.equal(BigInt(e.onset),time)
				const scale=1n<<BigInt(dots+Math.max(0,div))
				assert.equal(BigInt(e.ticks)*scale,BigInt(trial.unit)*(div<0?2n:1n)*((2n<<BigInt(dots))-1n))
				time+=BigInt(e.ticks)
			}
			assert.equal(String(time),match.ticks)
		}
		const events=parts.reduce((n,p)=>n+p.readings[0].events.length,0)
		reports.push({page,bars:result.bars,unique:result.unique,witnesses:result.witnesses.length,parts:parts.length,matched:matched.length,events})
	}
	fs.writeFileSync(root+dir+page+'.sequence-check.json',JSON.stringify({checks:b.checks,joint}))
	fs.writeFileSync(root+dir+page+'.time-support.json',JSON.stringify(projection))
}
if(fork){
	for(const t of read(prior+'joint-audit').filter(t=>t.unique&&t.parts===t.matched)){
		assert(reports.some(q=>q.page===t.page&&q.bars.join()===t.bars.join()&&q.unique&&q.events===t.events))
	}
}
console.log({distinct:seen.size,empty:reports.filter(t=>!t.witnesses).length})
console.log(totals)
fs.writeFileSync(root+dir+'joint-audit.json',JSON.stringify(reports))
console.log(reports.filter(t=>t.unique))
