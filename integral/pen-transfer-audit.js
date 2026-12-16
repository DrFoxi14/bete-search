'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {candidates}=require('./pen-transfer-flags')
const {proposals}=require('./pen-transfer')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const totals=[{},{}],changes=[]
for(const page of pages){
	const [a,b]=['ledger-fragments','pen-transfer'].map((name,i)=>{
		const dir='integral-'+name,trace={},e=evalPage(page,root+dir,trace)
		const measures={flags:e.flags.found,falseFlags:e.flags.fp,flagStems:e.flags.stemOk,flagLevels:e.flags.levelOk,heads:e.heads.tpMain,falseHeads:e.heads.fp.length,stems:e.stems.found,falseStems:e.stems.fp.length,
			beams:e.beams.found,falseBeams:e.beams.fp.length,headStem:e.headStem.recalled,stemBeam:e.stemBeam.recalled,
			wrongHS:e.headStem.wrong,wrongSB:e.stemBeam.wrong,unverifiedHS:e.headStem.unverifiable,unverifiedSB:e.stemBeam.unverifiable}
		for(const [k,v] of Object.entries(measures))totals[i][k]=(totals[i][k]||0)+v
		return {input:read(dir+'/'+page),trace,e,measures}
	})
	const r=b.input.relations
	assert.deepEqual(a.input.res,b.input.res)
	assert.deepEqual(a.input.relations.staves,r.staves)
	for(const [k,v] of Object.entries(a.measures)){
		if(/^(false|wrong|unverified)/.test(k))assert(b.measures[k]<=v,k)
		else assert(b.measures[k]>=v,k)
	}
	for(const k of ['flags','beams','headStem','stemBeam'])for(const id of a.e[k].foundIds)assert(b.e[k].foundIds.includes(id))
	for(const [id,target] of a.trace.heads)if(target!=null)assert.deepEqual(new Map(b.trace.heads).get(id),target)
	const added=r.signals.slice(a.input.relations.signals.length)
	if(!added.length){
		assert.deepEqual(a.input,b.input)
		continue
	}
	assert.deepEqual(b.input.priorBrain,a.input.brain)
	assert(!b.input.brain)
	const m=read('pen-continuity/'+page),im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const groups=read('integral-rhythm-pen-transfer/'+page).groups
	const beams=added.filter(t=>t.kind==='grindă-ambiguă')
	const flags=added.filter(t=>t.kind==='steag-ambiguu')
	assert.equal(added.length,beams.length+flags.length)
	for(const k of ['found','stemOk','levelOk'])assert.equal(b.e.flags[k]-a.e.flags[k],flags.length,k)
	for(const {proof:p} of flags){
		assert.equal(r.heads.find(h=>h.id===p.head).duration,null)
		const blank={...im,v:im.v.slice()}
		for(const e of a.input.res.graph.edges.filter(e=>p.edges.includes(e.id))){
			for(const [x,y] of e.points)blank.v[Math.round(x)+Math.round(y)*im.width]=0
		}
		assert(!candidates(a.input,m,blank).some(t=>t.stem===p.stem))
		assert(!candidates(a.input,{...m,flags:[...m.flags,...m.flags]},im).length)
		changes.push({page,stem:p.stem,flags:b.e.flags.foundIds.filter(i=>!a.e.flags.foundIds.includes(i))})
	}
	for(const {proof:p,prior} of beams){
		const beam=r.beams.find(t=>t.lineId===p.line)
		assert(beam.hypothesis&&beam.open)
		assert.equal(b.e.beams.found-a.e.beams.found,beams.length)
		assert.equal(b.e.stemBeam.recalled-a.e.stemBeam.recalled,beams.reduce((n,t)=>n+t.proof.ports.length,0))
		assert(p.open.every(i=>!beam.stems.includes(i)))
		assert(prior.heads.every(h=>h.id===p.loop?.id||r.heads.find(q=>q.id===h.id).duration===null))
		const group=groups.find(g=>g.members.includes(p.outer[0]))
		assert(group.issues.includes('grindă-ambiguă')&&!group.events.length)
		const blank={...im,v:im.v.slice()}
		const edge=a.input.res.graph.edges.find(e=>e.id===p.edges[0])
		for(const [x,y] of edge.points)blank.v[Math.round(x)+Math.round(y)*im.width]=0
		assert(!proposals(a.input,m,blank).some(t=>t.line===p.line))
		const fork={...m,pairs:[...m.pairs,...m.pairs]}
		assert.equal(proposals(a.input,fork,im).length,0)
		changes.push({page,beam:beam.id,confirmed:b.e.stemBeam.foundIds.filter(i=>!a.e.stemBeam.foundIds.includes(i)),open:p.open,issues:group.issues})
	}
}
assert.equal(pages.length,15)
console.table(totals)
console.log(changes)
fs.writeFileSync(root+'integral-pen-transfer/audit.json',JSON.stringify({totals,changes},null,'\t'))
