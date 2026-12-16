'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const cell=process.argv.includes('--pen-open-cell')
const {candidates,apply}=require(cell?'./pen-open-cell':'./pen-tip-carrier')
const root='data/int-results/',stages=cell?['pen-shaft-path','pen-open-cell']:['pen-flag-fork','pen-tip-carrier']
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const [before,after]=stages.map(k=>read('integral-'+k+'/ladder').rows)
assert.equal(before.length,after.length)
const changes=[]
for(const [i,row] of before.entries()){
	const {missing,...key}=row
	const {missing:next,...now}=after[i]
	assert.deepEqual(key,now)
	if(next.length)assert.deepEqual(next,missing)
	else if(missing.length){
		assert.deepEqual(missing,['beam'])
		changes.push(key)
	}
}
const totals=stages.map(()=>({}))
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=stages.map((k,i)=>{
		const dir=root+'integral-'+k,trace={},e=evalPage(page,dir,trace,{useInkPaths:cell})
		const measures={found:e.beams.found,fp:e.beams.fp.length,links:e.stemBeam.recalled,
			wrong:e.stemBeam.wrong,unverified:e.stemBeam.unverifiable}
		for(const [name,n] of Object.entries(measures))totals[i][name]=(totals[i][name]||0)+n
		return {trace,e,d:read('integral-'+k+'/'+page),ev:read('score-'+(k==='pen-shaft-path'?'pen-tip-carrier':k)+'/'+page+'.evidence')}
	})
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a.d,im)
	assert.equal(proofs.length,changes.filter(t=>t.page===page).length)
	for(const k of ['heads','stems','bars','headStem','dots','ledgers','flags'])assert.deepEqual(b.e[k],a.e[k])
	for(const k of ['beams','stemBeam'])for(const id of a.e[k].foundIds)assert(b.e[k].foundIds.includes(id))
	assert.equal(b.e.beams.found,a.e.beams.found+proofs.length)
	assert.equal(b.e.beams.fp.length,a.e.beams.fp.length-(cell?0:proofs.length))
	assert.equal(b.e.stemBeam.recalled,a.e.stemBeam.recalled+2*proofs.length)
	assert.equal(b.e.stemBeam.wrong,a.e.stemBeam.wrong)
	for(const p of proofs){
		const beamId=cell?b.d.relations.beams.find(t=>t.lineId===p.line&&t.open).id:p.beam
		const gt=new Map(b.trace.beams).get(beamId)
		assert(changes.some(t=>t.page===page&&gt.includes(t.extra)))
		for(const edge of cell?[...p.base,...p.edges]:[p.edge]){
			const copy=im.v.slice()
			for(const [x,y] of a.d.res.graph.edges[edge].points)copy[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.d,{...im,v:copy}).some(q=>q.line===p.line))
		}
		if(cell){
			const links=b.d.relations.links.beamStem.filter(t=>t.beamId===beamId)
			assert.deepEqual(links.map(t=>t.contact),['joint','detached'])
			assert(links.every(t=>t.hypothesis))
			for(const [x,y] of [p.holes[1].first,p.holes[1].last])assert(!im.v[y*im.width+x])
		}
		apply(a.d,p)
		const m=read('score-'+stages[1]+'/'+page+'.fill')
		const bid=m.vars.findIndex(v=>v.kind==='beam'&&v.ref===beamId)
		const beam=m.vars[bid]
		assert.deepEqual(beam.retained.map(i=>beam.choices[i].take),[0,1])
		for(const id of p.stems){
			const sid=m.vars.findIndex(v=>v.kind==='stem'&&v.ref===id),s=m.vars[sid]
			assert.equal(s.duration,null)
			const row=m.rows.find(t=>t.terms.some(z=>z.id===sid)&&t.terms.some(z=>z.id===bid))
			assert.equal(row.terms.length,2)
			for(const j of s.retained)for(const k of beam.retained){
				const sum=row.terms.reduce((n,t)=>n+BigInt(t.values[t.id===sid?j:k]),0n)
				assert.equal(sum===BigInt(row.target),s.choices[j].count===beam.choices[k].take)
			}
		}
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
console.log({totals,recovered:changes.length})
