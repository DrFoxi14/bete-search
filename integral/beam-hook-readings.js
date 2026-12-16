'use strict'
// Conditional on accepting the primary beam, filled heads, a single voice,
// ordinary subdivisions and no other modifiers. Units are sixteenths.
function readings(r){
	const out=[]
	for(const signal of r.signals){
		const c=signal.proof
		if(c?.primary==null||c.dot==null||!signal.hypothesis)continue
		const base=r.beams.find(b=>b.id===c.primary)
		const hook=r.beams.find(b=>b.hook&&signal.beams?.includes(b.id))
		if(!base||!hook||!base.stems.includes(c.previous)||!base.stems.includes(c.stem))continue
		if(!r.signals.some(t=>t.kind==='punct-ambiguu'&&t.heads.includes(c.head)&&t.items?.some(a=>a.kind==='masă'&&a.id===c.dot)))continue
		const pair=[c.previous,c.stem]
		if(r.beams.some(b=>b!==base&&b!==hook&&b.stems.some(i=>pair.includes(i))))continue
		const choices=[]
		for(const dotted of [false,true])for(const hooked of [false,true]){
			const first=dotted?3:2,second=hooked?1:2
			choices.push({dotted,hooked,first,second,total:first+second})
		}
		out.push({primary:base.id,pair,choices,duration:null})
	}
	return out
}
module.exports={readings}
if(require.main===module){
	const fs=require('fs'),assert=require('assert/strict')
	const {pages}=require('../data/muscima-pp/splits.json').waves.v1
	const {source,suffix}=require('./rhythm-input')
	const report=[]
	for(const page of pages){
		const {relations:r}=JSON.parse(fs.readFileSync(source+'/'+page+'.json','utf8'))
		const {groups}=require('../data/int-results/integral-rhythm'+suffix+'/'+page+'.json')
		for(const row of readings(r)){
			const group=groups.find(g=>row.pair.every(i=>g.members.includes(i)))
			assert(group.issues.length&&!group.events.length)
			assert.deepEqual(row.choices.map(t=>t.total).sort(),[3,4,4,5])
			report.push({page,...row,issues:group.issues})
		}
	}
	assert(report.length)
	fs.writeFileSync('data/int-results/readings'+suffix+'.json',JSON.stringify({unit:'sixteenth',conditional:true,report},null,2))
	console.log({unresolvedPairs:report.length})
}
