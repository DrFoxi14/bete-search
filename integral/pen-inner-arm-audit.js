'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const rung=process.argv.includes('--pen-beam-rungs')
const {candidates,apply}=require(rung?'./pen-beam-rungs':'./pen-inner-arm')
const {voices}=require('./score-voice-identity')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const stages=rung?['pen-inner-arm','pen-beam-rungs']:['pen-double-track','pen-inner-arm'],totals=[{},{}],found=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=stages.map((k,i)=>{
		const path=root+'integral-'+k,trace={flagLinks:[]},e=evalPage(page,path,trace,{useInkPaths:true})
		const measures={beams:e.beams.found,beamFP:e.beams.fp.length,links:e.stemBeam.recalled,
			wrong:e.stemBeam.wrong,unverified:e.stemBeam.unverifiable}
		for(const [name,n] of Object.entries(measures))totals[i][name]=(totals[i][name]||0)+n
		return {trace,e,d:read('integral-'+k+'/'+page),ev:read('score-'+k+'/'+page+'.evidence'),shared:read('score-'+k+'/'+page+'.shared')}
	})
	assert.deepEqual(voices(stages[0],page),voices(stages[1],page))
	assert.deepEqual(a.shared,b.shared)
	for(const k of ['heads','headStem','stems','bars','dots','ledgers','flags'])assert.deepEqual(a.e[k],b.e[k])
	for(const k of ['beams','stemBeam'])for(const id of a.e[k].foundIds)assert(b.e[k].foundIds.includes(id))
	for(const k of ['wrong','unverifiable'])assert.equal(a.e.stemBeam[k],b.e.stemBeam[k])
	assert.deepEqual(a.e.beams.fp,b.e.beams.fp)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a.d,im)
	assert.equal(b.e.stemBeam.recalled,a.e.stemBeam.recalled+proofs.length)
	for(const p of proofs){
		const r=b.d.relations,child=r.beams.find(t=>rung?t.id===p.beam:t.parent===p.parent&&t.stems.includes(p.stem))
		if(!rung)assert.equal(r.beams.find(t=>t.id===p.parent).lineIds.includes(p.line),false)
		const refs=new Map(b.trace.beams).get(child.id)
		assert.equal(refs.length,1)
		const key=new Map(b.trace.stems).get(p.stem)+':'+refs[0]
		assert(!a.e.stemBeam.foundIds.includes(key)&&b.e.stemBeam.foundIds.includes(key))
		for(const id of p.edges){
			const v=im.v.slice()
			for(const [x,y] of a.d.res.graph.edges[id].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.d,{...im,v}).some(q=>q.stem===p.stem))
		}
		const m=read('score-'+stages[1]+'/'+page+'.fill')
		const [s,parent,arm]=[['stem',p.stem],['beam',p.parent],['beam',child.id]].map(([kind,i])=>
			m.vars.findIndex(v=>v.kind===kind&&v.ref===i))
		const rows=m.rows.filter(t=>t.kind==='incidence'&&t.stem===p.stem)
		assert.equal(rows.length,2)
		const accepted=[]
		// Test every combination including those previously pruned by
		// other stems on the parent. The implication must hold locally.
		for(const [i,t] of m.vars[s].choices.entries())for(const [j,u] of m.vars[parent].choices.entries()){
			for(const [k,v] of m.vars[arm].choices.entries()){
				const picks=new Map([[s,i],[parent,j],[arm,k]])
				if(rows.every(row=>row.terms.reduce((n,z)=>n+BigInt(z.values[picks.get(z.id)]),0n)===BigInt(row.target))){
					accepted.push([t.count,u.take,v.take,...(rung?[v.omitStem===p.stem]:[])])
				}
			}
		}
		if(rung){
			assert.deepEqual(accepted,[[1,1,0,false],[1,1,1,true],[2,1,1,false]])
			for(const c of p.cells){
				const row=m.rows.find(t=>t.kind==='incidence'&&t.stem===c.stem)
				const term=row.terms.find(z=>z.id===arm)
				assert.deepEqual(term.values,['0','-1','-1'])
			}
		}else assert.deepEqual(accepted,[[1,1,0],[2,1,1]])
		assert.deepEqual(m.vars[s].retained.map(i=>m.vars[s].choices[i].count),[1,2])
		assert.equal(m.vars[s].duration,null)
		found.push({page,stem:p.stem,key,closed:!!p.paper})
		apply(a.d,p)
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
console.log({totals,found})
