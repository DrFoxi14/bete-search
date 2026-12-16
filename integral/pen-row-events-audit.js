'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {candidates,apply}=require('./pen-row-events')
const {project}=require('./score-time-support')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const dir='score-pen-row-events/',prior='score-pen-flag-review/'
const totals=[{},{}]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=['flag-review','row-events'].map((k,i)=>{
		const path='integral-pen-'+k,trace={flagLinks:[],flagMisses:[]}
		const e=evalPage(page,root+path,trace,{useInkPaths:true})
		for(const [key,n] of Object.entries({heads:e.heads.tpMain,headFP:e.heads.fp.length,stems:e.stems.found,stemFP:e.stems.fp.length,
			links:e.headStem.recalled,wrong:e.headStem.wrong,flags:e.flags.found,flagFP:e.flags.fp}))totals[i][key]=(totals[i][key]||0)+n
		return {trace,e,d:read(path+'/'+page)}
	})
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),proofs=candidates(a.d,im)
	const notes=proofs.filter(p=>p.kind==='note').length
	for(const k of ['bars','ledgers','beams','dots'])assert.deepEqual(a.e[k],b.e[k])
	for(const k of ['heads','stems']){
		const map=new Map(b.trace[k])
		for(const [i,id] of a.trace[k])assert.equal(map.get(i),id)
		assert.deepEqual(a.e[k].fp,b.e[k].fp)
	}
	assert.equal(b.e.heads.tpMain,a.e.heads.tpMain+notes)
	assert.equal(b.e.stems.found,a.e.stems.found+notes)
	assert.equal(b.e.headStem.recalled,a.e.headStem.recalled+notes)
	assert.equal(b.e.headStem.wrong,a.e.headStem.wrong)
	assert.deepEqual(a.trace.flagMisses,b.trace.flagMisses)
	assert.deepEqual(a.trace.flagLinks,b.trace.flagLinks.slice(0,a.trace.flagLinks.length))
	for(const k of ['found','tp','stemOk','levelOk'])assert.equal(b.e.flags[k],a.e.flags[k]+2*notes)
	const m=read(dir+page+'.fill'),old=read(prior+page+'.fill'),voices=read(dir+page+'.voices')
	const projection=project(m,voices)
	assert.equal(old.vars.length+proofs.length,m.vars.length)
	for(const t of old.vars){
		const q=m.vars.find(u=>u.kind===t.kind&&u.ref===t.ref)
		assert.deepEqual(q.choices,t.choices)
		assert.deepEqual(q.retained,t.retained)
	}
	for(const e of read(prior+page+'.time-support').events){
		const q=projection.events.find(t=>t.kind===e.kind&&t.ref===e.ref)
		assert.equal(q.duration,null)
		for(const k of e.ticks)assert(q.ticks.includes(k))
	}
	if(proofs.length){
		const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		const heads=new Map(b.trace.heads),stems=new Map(b.trace.stems),rests=new Map()
		for(const p of proofs){
			const v=im.v.slice()
			for(const k of p.edges)for(const [x,y] of a.d.res.graph.edges[k].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.d,{...im,v}).some(t=>t.edges.some(i=>p.edges.includes(i))))
		}
		for(const p of proofs){
			apply(a.d,p)
			const r=a.d.relations
			const t=p.kind==='rest'?r.symbols.at(-1):r.stems.at(-1)
			const q=m.vars.find(u=>u.kind===(p.kind==='rest'?'rest':'stem')&&u.ref===t.id)
			assert.equal(q.duration,null)
			assert(q.retained.some(i=>q.choices[i].reading==='unassigned'&&q.choices[i].ticks==='0'))
			if(p.kind==='rest'){
				const hits=nodes.filter(n=>n.cls.startsWith('rest')&&p.edges.every(k=>a.d.res.graph.edges[k].points.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))))
				assert.equal(hits.length,1)
				assert.equal(hits[0].cls,'rest8th')
				rests.set(t.id,hits[0])
			}else{
				const h=byId.get(heads.get(t.heads[0]))
				assert.equal(h.cls,'noteheadFull')
				assert(h.out.includes(stems.get(t.id)))
				const marks=b.trace.flagLinks.filter(([id])=>id===t.id)
				assert.deepEqual(marks.map(([,f,k])=>[h.out.includes(f),k]),[[true,1],[true,2]])
			}
		}
		for(const [index,s] of voices.sides.entries()){
			if(!s.events.some(i=>m.vars[i].kind==='rest'&&rests.has(m.vars[i].ref)))continue
			const observed=s.events.map(i=>{
				const t=m.vars[i]
				return t.kind==='rest'?rests.get(t.ref):byId.get(heads.get(t.heads[0]))
			})
			const staff=observed[0].out.find(id=>byId.get(id).cls==='staff')
			const r=a.d.relations,[lo,hi]=s.bars.map(i=>r.barlines.find(t=>t.id===i).U)
			const expected=nodes.filter(n=>{
				const u=(n.left+n.w/2)*r.frame.d[0]+(n.top+n.h/2)*r.frame.d[1]
				return lo<u&&u<hi&&/^(notehead|rest)/.test(n.cls)&&n.out.includes(staff)
			})
			assert.deepEqual(observed.map(n=>n.id).sort(),expected.map(n=>n.id).sort())
			const correct=s.options.flatMap((o,k)=>o.voices.length===1&&s.events.every((i,j)=>{
				const t=m.vars[i],q=t.choices[o.picks[s.ids.indexOf(i)]],h=observed[j]
				if(t.kind==='rest')return q.reading==='rest'&&q.count===1
				const marks=h.out.map(id=>byId.get(id).cls)
				return q.reading!=='unassigned'&&h.out.includes(stems.get(t.ref))&&q.hollow===(h.cls==='noteheadHalf')&&
					q.flag===marks.filter(c=>c.startsWith('flag')).length&&q.count===marks.filter(c=>c==='beam').length&&
					q.d===marks.filter(c=>c==='augmentationDot').length
			})?[k]:[])
			const system=voices.systems.findIndex(t=>t.sides.includes(index)),chain=voices.timeline.chains.find(c=>c.ids.includes(system))
			const support=chain.solutions.filter(o=>o.intervals[chain.ids.indexOf(system)].support[voices.systems[system].sides.indexOf(index)].some(i=>correct.includes(i)))
			assert(support.length)
			const {readings,groups}=read(dir+page+'.ordered').sides[index]
			const match=readings.find(q=>q.events&&correct.includes(q.option))
			assert(match)
			const group=groups.find(q=>q.options.includes(match.option))
			const witnesses=group.witnesses[group.options.indexOf(match.option)]
			for(const witness of witnesses){
				const compatible=readings.filter(t=>group.options.includes(t.option)&&witness.every(([key,value])=>{
					const [id,field]=key.split('.')
					const e=t.events.find(q=>q.id===Number(id))
					return (m.vars[e.id].choices[e.pick][field]??null)===value
				}))
				assert.deepEqual(compatible,[match])
				for(const [key,value] of witness){
					const [id,field]=key.split('.')
					if(field!=='d'||value!==1)continue
					const t=m.vars[Number(id)],h=byId.get(heads.get(t.heads[0]))
					const dots=h.out.map(i=>byId.get(i)).filter(n=>n.cls==='augmentationDot')
					assert.equal(dots.length,1)
					assert(r.signals.some(sig=>sig.kind==='punct-ambiguu'&&sig.stems.includes(t.ref)&&sig.heads.includes(t.heads[0])&&
						sig.items.some(it=>{
							if(it.kind!=='masă')return false
							const mass=a.d.res.graph.masses[it.id]
							return maskAt(dots[0],Math.round(mass.x),Math.round(mass.y))
						})))
				}
			}
			console.log({inventoryOptions:group.options.length,witnesses:JSON.stringify(witnesses)})
			const order=match.events.map(e=>observed[s.events.indexOf(e.id)].id)
			const u=n=>r.frame.d[0]*(n.left+n.w/2)+r.frame.d[1]*(n.top+n.h/2)
			assert.deepEqual(order,expected.sort((a,b)=>u(a)-u(b)).map(n=>n.id))
			console.log(match.events.map(e=>[e.onset,e.ticks]),{alternatives:readings.length})
			console.log({page,staff:s.staff,events:observed.length,correct,ticks:s.options[correct[0]].ticks,vectors:support.length})
		}
		if(a.d.brain){
			assert(!a.d.priorBrain)
			a.d.priorBrain=a.d.brain
			delete a.d.brain
		}
	}
	assert.deepEqual(a.d,b.d)
	fs.writeFileSync(root+dir+page+'.time-support.json',JSON.stringify(projection))
}
console.log(totals)
