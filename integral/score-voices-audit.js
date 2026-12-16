'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {join}=require('./score-voices')
const {source,dir}=require('./score-source')
const read=p=>JSON.parse(fs.readFileSync(dir+p+'.json','utf8'))
const baseline=read('audit').find(t=>t.stats.reviewFill)
const counts={pages:0,pairs:0,mono:0,poly:0,systems:0,monoSystems:0,polySystems:0,chains:0,solvedChains:0,options:0,comparable:0,referenceMono:0,referencePoly:0}
const report=[]
const sorted=a=>[...a].sort((a,b)=>a-b)
for(const page of pages){
	counts.pages++
	const m=read(page+'.fill'),v=read(page+'.voices')
	let relations
	const trace={}
	evalPage(page,source,trace)
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const heads=new Map(trace.heads),stems=new Map(trace.stems)
	assert.equal(v.reconstructed,false)
	assert.equal(v.pairs.length,m.spans.filter(t=>!t.reasons.length).length)
	function truth(t){
		if(t.kind!=='stem'||!t.heads.length)return null
		const owners=t.heads.map(i=>byId.get(heads.get(i)))
		if(owners.some(n=>!n||!['noteheadFull','noteheadHalf'].includes(n.cls)||!n.out.includes(stems.get(t.ref))))return null
		return t.choices.flatMap((o,i)=>o.reading!=='unassigned'&&owners.every(n=>{
			const marks=n.out.map(j=>byId.get(j))
			const flags=marks.filter(q=>q.cls.startsWith('flag'))
			const flag=flags.length?flags[0].cls.startsWith('flag16th')?2:1:0
			return flags.length<=1&&o.flag===flag&&o.hollow===(n.cls==='noteheadHalf')&&
				o.count===marks.filter(q=>q.cls==='beam').length&&o.d===marks.filter(q=>q.cls==='augmentationDot'&&q.in.includes(n.id)).length
		})?[i]:[])
	}
	const known=m.vars.map(truth)
	const {relations:r}=JSON.parse(fs.readFileSync(source+'/'+page+'.json','utf8'))
	const staffOf=n=>n.out.filter(i=>byId.get(i).cls==='staff')
	const matches=new Map()
	for(const st of r.staves){
		const votes=new Map()
		for(const h of r.heads.filter(h=>h.staff===st.id&&heads.has(h.id))){
			for(const i of staffOf(byId.get(heads.get(h.id))))votes.set(i,(votes.get(i)||0)+1)
		}
		const top=[...votes.keys()].filter(i=>votes.get(i)===Math.max(...votes.values()))
		if(top.length===1)matches.set(st.id,top[0])
	}
	// Audit only. A complete inventory requires both directions. Staff
	// correspondence is a diagnostic based on a unique plurality of links.
	function inventory(span){
		const refs=span.staves.map(i=>matches.get(i))
		if(refs.some(i=>i==null||[...matches.values()].filter(j=>i===j).length!==1))return null
		const [a,b]=span.bars.map(i=>r.barlines.find(t=>t.id===i).U)
		const expected=nodes.filter(n=>{
			const u=r.frame.d[0]*(n.left+n.w/2)+r.frame.d[1]*(n.top+n.h/2)
			return u>a&&u<b&&/^(notehead|rest)/.test(n.cls)&&staffOf(n).some(i=>refs.includes(i))
		})
		const seen=span.events.flatMap(i=>m.vars[i].heads.map(h=>heads.get(h)))
		const misplaced=span.events.flatMap(i=>m.vars[i].heads.map(h=>heads.get(h)).filter(j=>!staffOf(byId.get(j)).includes(matches.get(m.vars[i].staff))))
		const missing=expected.filter(n=>!seen.includes(n.id)).map(n=>[n.id,n.cls])
		const extra=seen.filter(i=>!expected.some(n=>n.id===i))
		return {refs,misplaced,missing,extra,complete:!missing.length&&!extra.length&&!misplaced.length&&new Set(seen).size===seen.length}
	}
	for(const side of v.sides){
		const rows=m.independent.filter(c=>c.ids.some(i=>side.events.includes(i))).flatMap(c=>c.rows)
		for(const o of side.options){
			counts.options++
			const picks=new Map(side.ids.map((i,k)=>[i,o.picks[k]]))
			const present=side.events.filter(id=>{
				const choice=m.vars[id].choices[picks.get(id)]
				if(choice.reading!=='unassigned')return true
				assert.equal(choice.ticks,'0')
				if(m.vars[id].kind!=='rest'){
					assert.equal(m.vars[id].kind,'stem')
					if(!choice.header){
						relations??=JSON.parse(fs.readFileSync(source+'/'+page+'.json','utf8')).relations
						const witnesses=relations.signals.filter(t=>(t.source==='pen-ledger-ring'||['pen-row-events','pen-flag-pair','pen-gap-return','pen-row-turn','pen-row-span','pen-row-curl','pen-row-fork'].includes(t.source)&&t.kind==='ancoră-ambiguă')&&t.stems.includes(m.vars[id].ref))
						assert.equal(witnesses.length,1)
						assert.deepEqual(witnesses[0].heads,m.vars[id].heads)
						if(witnesses[0].source==='pen-row-fork'){
							const {heads,stems,proof}=witnesses[0]
							assert.equal(choice.interstaff,proof.kind==='loop')
							const h=relations.heads.find(q=>q.id===heads[0])
							if(choice.interstaff){
								assert(h.hollow&&h.id===proof.head&&stems[0]===proof.stem)
								assert(relations.signals.some(t=>t.kind==='portativ-ambiguu'&&t.stems.includes(proof.stem)))
							}else{
								assert.deepEqual([h.x,h.y],[proof.x,proof.y])
								assert.deepEqual(relations.stems.find(s=>s.id===stems[0]).lineIds,proof.lines)
							}
							return false
						}
						if(['pen-row-turn','pen-row-span','pen-row-curl'].includes(witnesses[0].source)){
							const {heads,stems,proof}=witnesses[0]
							assert(!proof.prior)
							assert.equal(relations.heads.find(h=>h.id===heads[0]).mass,proof.mass)
							assert.deepEqual(relations.signals.filter(t=>t.source===witnesses[0].source&&t.kind==='steag-ambiguu'&&
								t.stems.includes(stems[0])&&t.heads.includes(heads[0])).map(t=>t.flags),witnesses[0].source!=='pen-row-turn'?proof.flags.map((_,i)=>i+1):[1,2])
							return false
						}
						if(witnesses[0].source==='pen-gap-return'){
							const {heads,stems,proof}=witnesses[0]
							const h=relations.heads.find(q=>q.id===heads[0])
							assert.deepEqual([h.x,h.y],[proof.x,proof.y])
							assert.deepEqual(relations.stems.find(s=>s.id===stems[0]).lineIds,proof.lines)
							assert(proof.edges.includes(proof.headEdge))
							const flags=relations.signals.filter(t=>t.source==='pen-gap-return'&&t.kind==='steag-ambiguu'&&
								t.stems.includes(stems[0])&&t.heads.includes(heads[0]))
							assert.deepEqual(flags.map(t=>[t.flags,t.detached]),[[1,false],[2,true]])
							assert.deepEqual(flags.map(t=>t.items.map(q=>q.id)),proof.items)
							return false
						}
						if(['pen-row-events','pen-flag-pair'].includes(witnesses[0].source)){
							const {heads,stems,proof}=witnesses[0]
							if(witnesses[0].source==='pen-row-events')assert.equal(proof.kind,'note')
							else assert(['new','shared'].includes(proof.kind))
							assert.equal(relations.heads.find(h=>h.id===heads[0]).mass,proof.mass)
							assert.equal(relations.stems.find(s=>s.id===stems[0]).lineId,proof.line)
							assert.deepEqual(relations.signals.filter(t=>t.source===witnesses[0].source&&t.kind==='steag-ambiguu'&&
								t.stems.includes(stems[0])&&t.heads.includes(heads[0])).map(t=>t.flags),[1,2])
							return false
						}
						assert.equal(witnesses[0].proof.ledgers.length,2)
						assert.equal(witnesses[0].proof.faces.length,2)
					}
				}
				return false
			})
			assert.deepEqual(sorted(o.voices.flat()),sorted(present))
			for(const [id,a] of picks)assert(m.vars[id].retained.includes(a))
			for(const j of rows){
				const r=m.rows[j]
				assert.equal(r.terms.reduce((s,t)=>s+BigInt(t.values[picks.get(t.id)]),0n),BigInt(r.target))
			}
			const owners=new Map()
			for(const [j,voice] of o.voices.entries()){
				let total=0n
				for(const id of voice){
					const t=m.vars[id]
					assert.equal(t.staff,side.staff)
					total+=BigInt(t.choices[picks.get(id)].ticks)
					owners.set(id,j)
				}
				assert.equal(total,BigInt(o.ticks))
			}
			for(const id of side.ids)if(m.vars[id].kind==='beam'&&m.vars[id].choices[picks.get(id)].take){
				const events=rows.map(i=>m.rows[i].terms).filter(ts=>ts.slice(1).some(t=>t.id===id&&BigInt(t.values[picks.get(id)])!==0n)).map(ts=>ts[0].id)
				assert(new Set(events.filter(i=>owners.has(i)).map(i=>owners.get(i))).size<=1)
			}
		}
	}
	function verify(s,solution,picks=new Map()){
		for(const [k,id] of s.sides.entries()){
			const side=v.sides[id],o=side.options[solution.witness[k]]
			assert.equal(o.ticks,solution.ticks)
			for(const [j,i] of side.ids.entries()){
				if(picks.has(i))assert.equal(picks.get(i),o.picks[j])
				picks.set(i,o.picks[j])
			}
		}
	}
	for(const s of [...v.pairs,...v.systems])for(const w of [...s.mono,...s.common])verify(s,w)
	for(const p of v.pairs){
		counts.pairs++
		const span=m.spans[p.index]
		assert.deepEqual(sorted(p.sides.flatMap(i=>v.sides[i].events)),sorted(span.events))
		const mono=!!p.mono.length,poly=!!p.common.length
		assert.equal(mono,baseline.intervals.find(t=>t.page===page&&t.span===p.index).compatible)
		assert(!mono||poly)
		if(mono)counts.mono++
		if(poly)counts.poly++
		if(!span.events.every(i=>known[i]!==null))continue
		counts.comparable++
		const parts=p.sides.map(i=>{
			const s=v.sides[i]
			return {...s,options:s.options.filter(o=>s.events.every(j=>known[j].includes(o.picks[s.ids.indexOf(j)])))}
		})
		const referenceMono=!!join(parts,true).length,referencePoly=!!join(parts).length
		if(referenceMono)counts.referenceMono++
		if(referencePoly)counts.referencePoly++
		report.push({page,inventory:inventory(span),index:p.index,bars:span.bars,events:span.events.length,mono,poly,referenceMono,referencePoly,
			absent:span.events.filter(i=>!known[i].length),individual:parts.map(t=>[...new Set(t.options.map(o=>o.ticks))])})
	}
	for(const s of v.systems){
		counts.systems++
		if(s.mono.length)counts.monoSystems++
		if(s.common.length)counts.polySystems++
	}
	for(const c of v.timeline.chains){
		counts.chains++
		if(c.solutions.length)counts.solvedChains++
		for(const t of c.solutions){
			const picks=new Map(),time=new Map(t.proof.time.map(([i,x])=>[i,BigInt(x)]))
			for(const [a,b] of c.links)assert(time.get(a)<time.get(b))
			for(const [j,interval] of t.intervals.entries()){
				const [a,b]=interval.bars
				assert.deepEqual(interval.bars,v.systems[c.ids[j]].bars)
				assert.equal(time.get(b)-time.get(a),BigInt(interval.ticks)*BigInt(t.proof.scale))
				verify(v.systems[c.ids[j]],interval,picks)
			}
		}
	}
}
const complete=report.filter(t=>t.inventory?.complete)
counts.inventoryMatches=complete.length
counts.inventoryMono=complete.filter(t=>t.referenceMono).length
counts.inventoryPoly=complete.filter(t=>t.referencePoly).length
fs.writeFileSync(dir+'voices-audit.json',JSON.stringify({counts,report},null,'\t'))
console.log(counts)
