'use strict'
const assert=require('assert/strict')
const root='../data/int-results/'
const read=s=>require(root+s+'.json')
const prior=read('rhythm-census-flank-dots')
const chain=['circuit-hooks','return-hooks','paired-cycle-hooks','rim-hooks','shaft-end-hooks','row-fork-hooks','split-tip-hooks','open-fork-hooks','terminal-arm-hooks','row-loop-hooks']
const last=chain.find(s=>process.argv.includes('--'+s))||chain[0]
const stages=['port-hooks',...chain.slice(0,chain.indexOf(last)+1)]
const next=read('rhythm-census-'+stages.at(-1))
const gained=[]
const changes=stages.flatMap(s=>read(s).report)
assert.equal(prior.reference.length,next.reference.length)
for(const [i,t] of prior.reference.entries()){
	const q=next.reference[i]
	const matches=changes.filter(c=>c.page===t.page&&t.stems.includes(c.stem))
	const [match]=matches
	if(!match){
		assert.deepEqual(q,t)
		continue
	}
	assert(!t.complete)
	if(match.unresolved){
		assert(matches.every(c=>c.unresolved))
		const refs=matches.flatMap(c=>c.ink.map(a=>a.ref))
		const known=matches.flatMap(c=>c.unresolved.alreadyLocated)
		assert.equal(new Set(refs).size,refs.length)
		assert(!q.complete)
		assert.deepEqual(q,{...t,issues:[...new Set([...t.issues,'competing-count','grindă-ambiguă'])].sort(),absent:{...t.absent,
			beams:t.absent.beams.filter(i=>!refs.includes(i)),
			sb:t.absent.sb.filter(([s,i])=>!matches.some(c=>c.stem===s&&c.ink.some(a=>a.ref===i)))}})
		assert.equal(t.absent.sb.length-q.absent.sb.length,refs.length)
		assert.equal(t.absent.beams.length-q.absent.beams.length,refs.length-known.length)
		continue
	}
	if(match.openBridge){
		const refs=match.ink.map(a=>a.ref)
		assert(!q.complete&&q.absent.beams.length)
		assert.deepEqual(q,{...t,issues:['competing-count','grindă-ambiguă'],absent:{...t.absent,
			beams:t.absent.beams.filter(i=>!refs.includes(i)),
			sb:t.absent.sb.filter(([s,i])=>s!==match.stem||!refs.includes(i))}})
		assert.equal(t.absent.sb.length-q.absent.sb.length,refs.length)
		assert.equal(t.absent.beams.length-q.absent.beams.length,refs.length)
		continue
	}
	assert.equal(q.complete,!match.conflict)
	for(const key of ['heads','stems','beams','matches'])assert.deepEqual(q[key],t[key])
	assert.deepEqual(t.absent.beams,match.ink.map(a=>a.ref))
	assert.deepEqual(t.absent.sb,match.ink.map(a=>[match.stem,a.ref]))
	assert(Object.values(q.absent).every(v=>!v.length))
	if(match.conflict){
		assert.deepEqual(q.issues,['competing-count','grindă-ambiguă'])
		assert(t.beams.includes(match.conflict.primary)&&!t.stems.includes(match.conflict.peer))
		continue
	}
	if(match.normalizePeer){
		assert.deepEqual(t.issues,['competing-count','count-disagreement'])
		assert.deepEqual(q.issues,['competing-count'])
	}else assert.deepEqual(q.issues,[...new Set([...t.issues,'competing-count'])].sort())
	gained.push({page:q.page,stems:q.stems,beams:q.beams})
}
assert.equal(gained.length,changes.filter(c=>!c.conflict&&!c.openBridge&&!c.unresolved).length)
assert.equal(next.sum.complete,prior.sum.complete+gained.length)
for(const key of ['verified','events','missing','ambiguous','wrongValue','conflicts'])assert.equal(next.sum[key],prior.sum[key])
assert.deepEqual(prior.report.filter(g=>g.complete),next.report.filter(g=>g.complete&&!gained.some(t=>t.page===g.page&&t.beams.join()===g.components[0].join())))
console.log({preserved:prior.sum.complete,gained})
