'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {candidates,apply}=require('./pen-beam-ring')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const changed=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=['pen-mass-pivot','pen-beam-ring'].map(k=>{
		const dir=root+'integral-'+k,trace={flagLinks:[]},e=evalPage(page,dir,trace,{useInkPaths:true})
		return {trace,e,d:read('integral-'+k+'/'+page),ev:read('score-'+k+'/'+page+'.evidence')}
	})
	assert.deepEqual(a.trace,b.trace)
	for(const k of ['heads','stems','bars','headStem','dots','ledgers','flags','beams'])assert.deepEqual(a.e[k],b.e[k])
	const {beamCount:old,...prior}=a.e.stemBeam,{beamCount:now,...current}=b.e.stemBeam
	assert.deepEqual(prior,current)
	assert(now.wrong<=old.wrong)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a.d,im)
	const m=read('score-pen-beam-ring/'+page+'.fill')
	for(const p of proofs){
		const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		const r=a.d.relations,g=a.d.res.graph,heads=new Map(a.trace.heads)
		const owners=p.stems.flatMap(id=>r.stems.find(s=>s.id===id).heads.map(h=>byId.get(heads.get(h))))
		const references=owners[0].out.filter(i=>owners.every(h=>h.out.includes(i))).map(i=>byId.get(i))
		const labels=p.edges.map(id=>references.filter(n=>['beam','slur'].includes(n.cls)&&
			g.edges[id].points.every(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))).map(n=>n.cls))
		for(const id of p.edges){
			const copy=im.v.slice()
			for(const [x,y] of g.edges[id].points)copy[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.d,{...im,v:copy}).some(q=>q.face===p.face))
		}
		const vars=[...p.beams.map(i=>['beam',i]),...p.stems.map(i=>['stem',i])].map(([kind,i])=>
			m.vars.findIndex(v=>v.kind===kind&&v.ref===i))
		const eq=m.rows.filter(t=>t.kind==='incidence'&&p.stems.includes(t.stem))
		assert.equal(eq.length,2)
		const tuples=[]
		function visit(picks){
			if(picks.length<vars.length){
				for(const k of m.vars[vars[picks.length]].retained)visit([...picks,k])
				return
			}
			const ok=eq.every(t=>t.terms.reduce((s,z)=>s+BigInt(z.values[picks[vars.indexOf(z.id)]]),0n)===BigInt(t.target))
			if(ok)tuples.push(vars.map((v,j)=>{
				const choice=m.vars[v].choices[picks[j]]
				return j<2?choice.take:choice.count
			}))
		}
		visit([])
		assert.deepEqual(tuples,[[0,1,1,1],[1,0,1,1],[1,1,2,2]])
		assert.deepEqual(labels.flat().sort(),['beam','slur'])
		changed.push({page,labels,tuples})
		apply(a.d,p)
		for(const h of b.d.relations.heads.filter(h=>h.stems.some(i=>p.stems.includes(i))))assert.equal(h.duration,null)
	}
	if(proofs.length&&a.d.brain){
		assert(!a.d.priorBrain)
		a.d.priorBrain=a.d.brain
		delete a.d.brain
	}
	assert.deepEqual(a.d,b.d)
	for(const t of a.ev){
		const u=b.ev.find(q=>q.stem===t.stem)
		for(const o of t.options)assert(u.options.some(q=>['count','d','flag','hollow'].every(k=>o[k]===q[k])))
	}
}
console.log(JSON.stringify(changed))
