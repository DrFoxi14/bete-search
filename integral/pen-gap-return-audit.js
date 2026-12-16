'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {compare}=require('./score-sequence-reference')
const curl=process.argv.includes('--pen-row-curl')
const fork=process.argv.includes('--pen-row-fork')
const pair=process.argv.includes('--pen-row-pair')
const ownership=process.argv.includes('--pen-row-ownership')
const hook=process.argv.includes('--pen-row-hook')
const span=process.argv.includes('--pen-row-span')
const turn=process.argv.includes('--pen-row-turn')
const seat=process.argv.includes('--pen-beam-seat')
const {pixels}=require('./gap-mass')
const arm=process.argv.includes('--pen-group-arm')
const {candidates,apply}=require(curl?'./pen-row-curl':fork?'./pen-row-fork':pair?'./pen-row-pair':ownership?'./pen-row-ownership':hook?'./pen-row-hook':span?'./pen-row-span':turn?'./pen-row-turn':seat?'./pen-beam-seat':arm?'./pen-group-arm':'./pen-gap-return')
const stages=curl?['row-fork','row-curl']:fork?['row-pair','row-fork']:pair?['row-ownership','row-pair']:ownership?['row-hook','row-ownership']:hook?['row-span','row-hook']:span?['rest-fork','row-span']:turn?['beam-seat','row-turn']:seat?['group-arm','beam-seat']:arm?['gap-return','group-arm']:['row-arc','gap-return']
const root='data/int-results/',totals=[{},{}]
assert.equal(pages.length,15)
for(const page of pages){
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const [a,b]=stages.map((name,i)=>{
		const dir=root+'integral-pen-'+name,trace={flagLinks:[]}
		const e=evalPage(page,dir,trace,{useInkPaths:true})
		const d=JSON.parse(fs.readFileSync(dir+'/'+page+'.json'))
		const read=k=>JSON.parse(fs.readFileSync(root+'score-pen-'+name+'/'+page+'.'+k+'.json'))
		const m=read('fill'),checks=compare(d,trace,gt,m,read('voices'),read('ordered'),{chords:true})
		for(const [k,n] of Object.entries({heads:e.heads.tpMain,headFP:e.heads.fp.length,dots:e.dots.found,dotFP:e.dots.fp,flags:e.flags.found,flagFP:e.flags.fp,
			stems:e.stems.found,stemFP:e.stems.fp.length,beams:e.beams.found,beamFP:e.beams.fp.length,
			stemOk:e.flags.stemOk,levelOk:e.flags.levelOk,links:e.headStem.recalled,wrong:e.headStem.wrong,
			contacts:e.stemBeam.recalled,wrongContact:e.stemBeam.wrong,sides:checks.filter(q=>q.matches.length).length}))
			totals[i][k]=(totals[i][k]||0)+n
		return {trace,e,d,m,checks}
	})
	const proofs=candidates(a.d,im)
	const relocated=ownership||seat?proofs.length:turn?proofs.filter(p=>p.prior).length:0
	const notes=pair||hook?0:fork||span?proofs.filter(p=>p.kind==='note').length:arm?0:proofs.length-relocated,branches=pair?proofs.filter(p=>p.kind==='branch').length:arm?proofs.length:0
	if(pair||curl){
		assert.equal(b.e.dots.found,a.e.dots.found+proofs.filter(p=>p.dot!=null).length)
		assert.equal(b.e.dots.fp,a.e.dots.fp)
		for(const id of a.e.dots.foundIds)assert(b.e.dots.foundIds.includes(id))
	}else assert.deepEqual(a.e.dots,b.e.dots)
	for(const key of ['bars','ledgers'])assert.deepEqual(a.e[key],b.e[key])
	for(const key of ['heads','stems','beams']){
		for(const [id,ref] of a.trace[key])assert.deepEqual(new Map(b.trace[key]).get(id),ref)
		if((ownership||seat||turn)&&key==='heads')assert.equal(a.e.heads.fp.length,b.e.heads.fp.length+relocated)
		else assert.deepEqual(a.e[key].fp,b.e[key].fp)
	}
	for(const key of ['headStem','stemBeam']){
		assert.equal(a.e[key].wrong,b.e[key].wrong)
		for(const id of a.e[key].foundIds)assert(b.e[key].foundIds.includes(id))
	}
	assert.equal(b.e.heads.tpMain,a.e.heads.tpMain+notes+relocated)
	assert.equal(b.e.stems.found,a.e.stems.found+notes)
	assert.equal(b.e.headStem.recalled,a.e.headStem.recalled+notes+relocated)
	assert.equal(b.e.beams.found,a.e.beams.found+branches)
	assert.equal(b.e.stemBeam.recalled,a.e.stemBeam.recalled+branches+proofs.filter(p=>p.branch!=null).length)
	assert.equal(a.e.flags.fp,b.e.flags.fp)
	assert.equal(b.e.flags.found,a.e.flags.found+(fork?0:pair?proofs.length-branches:ownership?proofs.filter(p=>p.flag!=null).length:hook?proofs.length:curl||span?proofs.reduce((sum,p)=>sum+(p.flags?.length||0),0):2*notes)+(turn?relocated:0))
	for(const id of a.e.flags.foundIds)assert(b.e.flags.foundIds.includes(id))
	for(const old of a.checks)for(const match of old.matches){
		const now=b.checks.find(q=>q.staff===old.staff&&q.bars.join()===old.bars.join())
		assert(now.matches.some(q=>JSON.stringify(q.ids)===JSON.stringify(match.ids)&&q.ticks===match.ticks&&q.staff===match.staff))
	}
	for(const p of proofs){
		const r=b.d.relations
		if(fork){
			const signal=r.signals.find(t=>t.source==='pen-row-fork'&&t.proof.edges.includes(p.edges[0]))
			const [stem]=signal.stems,[head]=signal.heads
			const v=b.m.vars.find(t=>t.kind==='stem'&&t.ref===stem)
			assert.equal(v.duration,null)
			const domain=v.retained.map(i=>v.choices[i])
			assert(domain.some(c=>c.reading==='unassigned'&&c.interstaff===(p.kind==='loop')))
			assert(domain.some(c=>c.reading!=='unassigned'))
			if(p.kind==='note'){
				const h=gt.byId.get(new Map(b.trace.heads).get(head))
				assert.equal(h.cls,'noteheadFull')
				assert(h.out.includes(new Map(b.trace.stems).get(stem)))
			}else{
				assert.deepEqual(r.heads.find(h=>h.id===head),a.d.relations.heads.find(h=>h.id===head))
				const hits=gt.nodes.filter(n=>p.edges.every(k=>a.d.res.graph.edges[k].points.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))))
				assert(hits.some(n=>n.cls.startsWith('character')||n.cls==='otherText'))
			}
			continue
		}
		if(span&&p.kind==='rest'){
			const hits=gt.nodes.filter(n=>n.cls.startsWith('rest')&&p.edges.every(k=>
				a.d.res.graph.edges[k].points.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))))
			assert.equal(hits.length,1)
			assert.equal(hits[0].cls,'rest8th')
			const sym=r.symbols.find(t=>t.source==='pen-row-span'&&t.edges.includes(p.edges[0]))
			const event=b.m.vars.find(t=>t.kind==='rest'&&t.ref===sym.id)
			assert.deepEqual(event.retained.map(i=>event.choices[i].reading),['rest','unassigned'])
			assert.equal(sym.duration,null)
			continue
		}
		const stem=turn||span||curl?r.signals.find(t=>t.source===(curl?'pen-row-curl':span?'pen-row-span':'pen-row-turn')&&t.proof.mass===p.mass).stems[0]:pair||ownership||hook||arm||seat?p.stem:r.signals.find(t=>t.source==='pen-gap-return'&&t.proof.stroke===p.stroke).stems[0]
		const s=r.stems.find(t=>t.id===stem),h=gt.byId.get(new Map(b.trace.heads).get(s.heads[0]))
		assert(h.out.includes(new Map(b.trace.stems).get(stem)))
		const v=b.m.vars.find(t=>t.kind==='stem'&&t.ref===stem)
		const choices=v.retained.map(i=>v.choices[i])
		assert.equal(v.duration,null)
		if(pair&&p.kind==='branch'){
			const child=r.beams.find(t=>t.parent===p.parent&&t.stems.includes(stem))
			for(const id of [child.id,p.parent])assert(new Map(b.trace.beams).get(id).some(i=>h.out.includes(i)))
			for(const count of [1,2])assert(choices.some(t=>t.count===count))
			const first=gt.byId.get(new Map(b.trace.heads).get(p.head))
			assert(first.out.includes(new Map(b.trace.stems).get(p.first)))
			assert(first.out.some(id=>b.e.dots.foundIds.includes(id)&&!a.e.dots.foundIds.includes(id)))
			const firstVar=b.m.vars.find(t=>t.kind==='stem'&&t.ref===p.first)
			for(const d of [0,1])assert(firstVar.retained.some(i=>firstVar.choices[i].d===d))
			const v=im.v.slice()
			for(const [x,y] of pixels(a.d.res.graph.masses[p.dot]))v[y*im.width+x]=0
			assert(!candidates(a.d,{...im,v}).some(t=>t.dot===p.dot))
		}else if(pair){
			const old=r.signals.find(t=>t.source==='pen-row-pair'&&t.stems.includes(stem)&&t.prior)
			assert.deepEqual(old.prior,a.d.relations.signals.find(t=>t.kind==='steag-ambiguu'&&t.stems.includes(stem)))
			for(const k of [1,2]){
				const links=b.trace.flagLinks.filter(([id,ref,n])=>id===stem&&k===n&&h.out.includes(ref))
				assert.equal(links.length,1)
				assert(gt.byId.get(links[0][1]).cls.startsWith(k===1?'flag8th':'flag16th'))
				assert(choices.some(t=>t.flag===k))
			}
		}else if(ownership){
			const old=r.signals.find(t=>t.source==='pen-row-ownership'&&t.stems.includes(stem)&&t.prior)
			assert.deepEqual(old.prior.head,a.d.relations.heads.find(q=>q.id===p.head))
			assert.deepEqual(old.prior.link,a.d.relations.links.headStem.find(q=>q.headId===p.head&&q.stemId===stem))
			assert.equal(h.cls,'noteheadFull')
			assert.equal(r.heads.find(q=>q.id===p.head).duration,null)
			assert.deepEqual(s,a.d.relations.stems.find(q=>q.id===stem))
			if(p.flag!=null){
				for(const k of [1,2]){
					const links=b.trace.flagLinks.filter(([id,ref,n])=>id===stem&&k===n&&h.out.includes(ref))
					assert.equal(links.length,1)
					assert(gt.byId.get(links[0][1]).cls.startsWith(k===1?'flag8th':'flag16th'))
					assert(choices.some(t=>t.flag===k))
				}
			}else{
				assert(s.beams.length)
				for(const id of s.beams)assert(new Map(b.trace.beams).get(id).some(i=>h.out.includes(i)))
			}
		}else if(hook){
			assert.equal(h.cls,'noteheadFull')
			assert(choices.some(t=>t.flag===1)&&choices.some(t=>!t.flag))
			const links=b.trace.flagLinks.filter(([id,ref,k])=>id===stem&&k===1&&h.out.includes(ref))
			assert.equal(links.length,1)
			assert(gt.byId.get(links[0][1]).cls.startsWith('flag8th'))
		}else if(seat){
			const old=r.signals.find(t=>t.source==='pen-beam-seat'&&t.stems.includes(stem)&&t.prior)
			assert.deepEqual(old.prior.head,a.d.relations.heads.find(q=>q.id===p.head))
			assert.equal(h.cls,'noteheadFull')
			for(const id of s.beams)assert(new Map(b.trace.beams).get(id).some(i=>h.out.includes(i)))
			for(const count of [1,2])assert(choices.some(t=>t.count===count&&!t.revise))
			for(const id of [p.mass,p.arm].filter(i=>i!=null)){
				const v=im.v.slice()
				for(const [x,y] of pixels(a.d.res.graph.masses[id]))v[y*im.width+x]=0
				assert(!candidates(a.d,{...im,v}).some(t=>t.stem===stem))
			}
		}else if(arm){
			const child=r.beams.find(t=>t.parent===p.parent&&t.stems.includes(stem))
			for(const id of [child.id,p.parent])assert(new Map(b.trace.beams).get(id).some(i=>h.out.includes(i)))
			for(const count of [1,2])assert(choices.some(t=>t.count===count))
		}else{
			if(turn||span||curl){
				if(curl&&p.dot!=null){
					assert(h.out.some(id=>b.e.dots.foundIds.includes(id)&&!a.e.dots.foundIds.includes(id)))
					for(const d of [0,1])assert(choices.some(t=>t.d===d))
					const v=im.v.slice()
					for(const [x,y] of pixels(a.d.res.graph.masses[p.dot]))v[y*im.width+x]=0
					assert(!candidates(a.d,{...im,v}).some(t=>t.dot===p.dot))
				}
				assert.equal(h.cls,'noteheadFull')
				const old=r.signals.find(t=>t.source==='pen-row-turn'&&t.stems.includes(stem)&&t.prior)
				if(p.prior){
					assert.deepEqual(old.prior.stem,a.d.relations.stems.find(q=>q.id===stem))
					assert.deepEqual(old.prior.head,a.d.relations.heads.find(q=>q.id===p.prior.head))
				}
				const v=im.v.slice()
				for(const [x,y] of pixels(a.d.res.graph.masses[p.mass]))v[y*im.width+x]=0
				assert(!candidates(a.d,{...im,v}).some(t=>t.mass===p.mass))
			}
			if(!p.prior)assert(choices.some(t=>t.reading==='unassigned'))
			for(const level of curl||span?p.flags.map((_,i)=>i+1):p.prior?[1]:[1,2]){
				const found=b.trace.flagLinks.filter(([id,ref,k])=>id===stem&&k===level&&h.out.includes(ref))
				assert.equal(found.length,1)
				assert(gt.byId.get(found[0][1]).cls.startsWith(level===1?'flag8th':'flag16th'))
				assert(choices.some(t=>t.flag===level))
			}
		}
	}
	for(const p of proofs){
		for(const i of p.support||p.edges){
			const v=im.v.slice()
			for(const [x,y] of a.d.res.graph.edges[i].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.d,{...im,v}).some(t=>t.edges.some(j=>p.edges.includes(j))))
		}
		apply(a.d,p)
	}
	if(proofs.length&&a.d.brain){
		assert(!a.d.priorBrain)
		a.d.priorBrain=a.d.brain
		delete a.d.brain
	}
	assert.deepEqual(a.d,b.d)
}
console.log(totals)
