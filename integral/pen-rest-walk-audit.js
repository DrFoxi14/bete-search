'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {candidates}=require('./pen-rest-walk')
const {openings}=require('./pen-staff-opening')
const {join}=require('./score-voices')
const root='data/int-results/',base='pen-rest-ports',stage='pen-rest-walk'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const score=(page,k=stage)=>read('score-'+k+'/'+page)
const rests=[],headers=[],verified=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=[base,stage].map(k=>{
		const dir='integral-'+k,trace={},e=evalPage(page,root+dir,trace)
		return {data:read(dir+'/'+page),e,trace}
	})
	assert.deepEqual(a.e,b.e)
	assert.deepEqual(a.trace,b.trace)
	const r=b.data.relations,old=a.data.relations
	const v=score(page+'.voices'),prev=score(page+'.voices',base)
	const m=score(page+'.fill'),before=score(page+'.fill',base)
	const active=model=>model.spans.filter(t=>!t.reasons.length).map(t=>[t.bars,t.staves])
	assert.deepEqual(active(m),active(before))
	for(const [i,s] of prev.sides.entries()){
		const now=v.sides[i]
		assert.deepEqual(s.bars,now.bars)
		assert.equal(s.staff,now.staff)
		const name=(model,id)=>model.vars[id].kind+'/'+model.vars[id].ref
		const ids=s.ids.map(id=>now.ids.findIndex(j=>name(before,id)===name(m,j)))
		assert(ids.every(i=>i>=0))
		for(const opt of s.options)assert(now.options.some(q=>q.ticks===opt.ticks&&q.voices.length===opt.voices.length&&
			ids.every((j,k)=>q.picks[j]===opt.picks[k])&&now.ids.every((id,j)=>ids.includes(j)||m.vars[id].choices[q.picks[j]].reading==='unassigned')))
	}
	const constrained=structuredClone(v)
	const added=r.signals.filter(t=>t.source===stage),groups=r.signals.filter(t=>t.source==='pen-staff-opening')
	if(!added.length&&!groups.length){
		assert.deepEqual(a.data,b.data)
		continue
	}
	assert.deepEqual(a.data.res,b.data.res)
	assert.deepEqual(old.staves,r.staves)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const points=t=>t.edges.flatMap(i=>a.data.res.graph.edges[i].points)
	const inside=(n,[x,y])=>maskAt(n,Math.round(x),Math.round(y))
	const staff=id=>b.e.clefTruth.find(q=>q.staff===id&&q.strict)?.gt
	const owners=new Map(b.trace.heads),shafts=new Map(b.trace.stems)
	function reference(t){
		const pts=points(t)
		const refs=nodes.filter(n=>n.cls==='restQuarter'&&n.out.includes(staff(t.staff))&&pts.filter(p=>inside(n,p)).length*2>pts.length)
		if(refs.length===1)return refs[0]
	}
	assert.deepEqual(candidates(a.data,im),added.map(t=>t.proof))
	assert.deepEqual(openings(a.data),groups.map(t=>t.proof))
	for(const t of added){
		const sym=r.symbols.find(s=>s.id===t.symbol),ref=reference(sym)
		assert(ref&&sym.hypothesis&&sym.duration===null)
		assert(points(sym).every(p=>inside(ref,p)))
		assert(!rests.some(z=>z.page===page&&z.reference===ref.id))
		const event=m.vars.find(q=>q.kind==='rest'&&q.ref===sym.id)
		assert.deepEqual(event.retained.map(i=>event.choices[i].reading),['rest','unassigned'])
		assert.equal(event.choices[1].ticks,'0')
		for(const k of sym.edges){
			const copy=im.v.slice()
			for(const [x,y] of a.data.res.graph.edges[k].points)copy[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.data,{...im,v:copy}).some(q=>q.edges.includes(k)))
		}
		rests.push({page,symbol:sym.id,reference:ref.id,samples:points(sym).length})
	}
	for(const {proof:p} of groups){
		for(const t of [...p.initial,...p.members]){
			const fp=b.e.heads.fp.find(h=>h.id===t.head)
			assert(fp&&b.e.stems.fp.some(s=>s.id===t.stem&&s.gt===fp.gt))
			assert(p.initial.includes(t)?fp.src.endsWith('Clef'):fp.parent==='timeSignature')
			const v=m.vars.find(v=>v.kind==='stem'&&v.ref===t.stem)
			assert(v.retained.some(i=>v.choices[i].header))
			headers.push({page,stem:t.stem,reference:fp.gt,kind:fp.src})
		}
	}
	// Compare an entire simultaneous inventory in both directions. The
	// reference filters solved witnesses only after inference is complete.
	for(const system of v.systems){
		const sides=system.sides.map(i=>v.sides[i])
		if(!sides.some(s=>s.events.some(i=>m.vars[i].kind==='rest'&&added.some(t=>t.symbol===m.vars[i].ref))))continue
		const [lo,hi]=system.bars.map(i=>r.barlines.find(t=>t.id===i).U)
		const selected=sides.map(s=>{
			const expected=nodes.filter(n=>{
				const u=r.frame.d[0]*(n.left+n.w/2)+r.frame.d[1]*(n.top+n.h/2)
				return u>lo&&u<hi&&/^(notehead|rest)/.test(n.cls)&&n.out.includes(staff(s.staff))
			})
			const options=s.options.filter(o=>{
				const seen=new Set()
				for(const id of s.events){
					const t=m.vars[id],q=t.choices[o.picks[s.ids.indexOf(id)]]
					if(q.reading==='unassigned')continue
					if(q.ticks!==m.unit||q.reading==='note'&&t.kind==='rest')return false
					if(t.kind==='rest'){
						const ref=reference(r.symbols.find(u=>u.id===t.ref))
						if(!ref||seen.has(ref.id))return false
						seen.add(ref.id)
					}else{
						for(const h of t.heads){
							const n=byId.get(owners.get(h))
							if(!n||seen.has(n.id)||n.cls!=='noteheadFull'||!n.out.includes(shafts.get(t.ref))||
								n.out.some(j=>/^(beam|flag|augmentationDot)/.test(byId.get(j).cls)))return false
							seen.add(n.id)
						}
					}
				}
				return seen.size===expected.length&&expected.every(n=>seen.has(n.id))
			})
			return {...s,options,expected:expected.map(n=>n.id)}
		})
		const solutions=join(selected,true)
		if(!solutions.length)continue
		const witnesses=solutions.map(sol=>({...sol,witness:sol.witness.map((k,j)=>sides[j].options.indexOf(selected[j].options[k]))}))
		for(const [i,j] of system.sides.entries())constrained.sides[j].options=selected[i].options.filter(o=>o.voices.length===1)
		verified.push({page,bars:system.bars,staves:selected.map(s=>s.staff),events:selected.map(s=>s.expected),unit:m.unit,solutions:witnesses})
	}
	const timeline=require('./score-time').timeline(constrained,r)
	for(const t of verified.filter(t=>t.page===page)){
		const id=v.systems.findIndex(s=>s.bars.join()===t.bars.join())
		const group=timeline.chains.find(c=>c.ids.includes(id))
		assert(group?.solutions.length)
		const joint=group.solutions[0]
		t.clock=joint.proof
		t.joint=joint.intervals.map((span,j)=>{
			const system=v.systems[group.ids[j]]
			return {...span,witness:span.witness.map((k,i)=>{
				const index=system.sides[i]
				const opt=constrained.sides[index].options[k]
				const found=v.sides[index].options.findIndex(o=>o.ticks===opt.ticks&&o.picks.join()===opt.picks.join()&&o.voices.length===opt.voices.length)
				assert(found>=0)
				return found
			})}
		})
	}
	for(const e of a.data.res.graph.edges){
		;[e.a,e.b]=[e.b,e.a]
		e.points.reverse()
	}
	assert.deepEqual(candidates(a.data,im),added.map(t=>t.proof))
}
const prior=score('audit',base)
for(const [i,t] of score('audit').entries())for(const e of t.errors)assert(prior[i].errors.some(q=>q.page===e.page&&q.stem===e.stem))
assert.equal(score('evidence-audit').stats.excluded,0)
assert(verified.length)
console.log({rests:rests.length,headers:headers.length,verified})
fs.writeFileSync(root+'integral-'+stage+'/audit.json',JSON.stringify({rests,headers,verified},null,'\t'))
