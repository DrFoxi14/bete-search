'use strict'
const assert=require('assert/strict')
const {projection}=require('./rhythm-graph')
const old={stems:[],beams:[]}
function fixture(){
	const heads=[{id:1,stems:[4],hollow:false},{id:2,stems:[4]},{id:3,stems:[5],hollow:false}]
	const stems=[{id:4,heads:[1,2],beams:[6],beamCount:1},{id:5,heads:[3],beams:[6,7],beamCount:2}]
	const beams=[{id:6,lineId:10,stems:[4,5]},{id:7,lineId:11,stems:[5]}]
	const headStem=heads.map(h=>({headId:h.id,stemId:h.stems[0]}))
	const beamStem=beams.flatMap(b=>b.stems.map(stemId=>({stemId,beamId:b.id})))
	return {heads,stems,beams,beamGroups:[[4,5]],links:{headStem,beamStem},signals:[]}
}
const graph=fixture(),result=projection(old,graph)
assert.deepEqual(graph,fixture())
assert.deepEqual(projection(graph,graph).groups,[])
assert.equal(result.status,'conditional')
assert.deepEqual(result.groups[0].events,[
	{stem:4,heads:[1,2],requiresFull:[2],beams:[6],baseQuarter:'1/2',duration:null},
	{stem:5,heads:[3],requiresFull:[],beams:[6,7],baseQuarter:'1/4',duration:null}
])
graph.beamGroups[0].reverse()
graph.beams.reverse()
graph.stems[0].heads.reverse()
assert.deepEqual(projection(old,graph),result)
function reject(reason,mutate){
	const r=fixture()
	mutate(r)
	const [group]=projection(old,r).groups
	assert(group.issues.includes(reason),reason)
	assert.deepEqual(group.events,[])
}
reject('cap-dincolo-de-portativ',r=>r.signals.push({kind:'cap-dincolo-de-portativ',stems:[4]}))
reject('contururi-tangente',r=>r.signals.push({kind:'contururi-tangente',stems:[4]}))
reject('tijă-prin-joncțiuni',r=>r.signals.push({kind:'tijă-prin-joncțiuni',stems:[4]}))
reject('contact-prin-gol',r=>r.signals.push({kind:'contact-prin-gol',stems:[4]}))
reject('contact-prin-alt-lob',r=>r.signals.push({kind:'contact-prin-alt-lob',stems:[4,8]}))
reject('head-links',r=>r.links.headStem.pop())
reject('head-ownership',r=>r.links.headStem.push({headId:1,stemId:99}))
reject('beam-links',r=>r.links.beamStem.pop())
reject('hollow-with-beam',r=>r.heads[0].hollow=true)
reject('duplicate-beam',r=>r.beams[1].lineIds=[10,11])
reject('count-disagreement',r=>r.stems[0].beamCount++)
reject('competing-count',r=>r.stems[0].alternatives=[{beamCount:2}])
reject('open-boundary',r=>r.beams[0].stems.push(9))
reject('missing-stem',r=>r.stems.pop())
reject('disconnected',r=>{
	r.beams[0].stems.pop()
	r.links.beamStem.splice(1,1)
	r.stems[1].beams.shift()
	r.stems[1].beamCount--
})
for(const kind of ['punte-deschisă','grindă-ambiguă','cap-sau-acord','cap-sau-steag','contradicție-umplere','steag-ambiguu']){
	reject(kind,r=>r.signals.push({kind,stems:[5]}))
}
reject('head-beam-conflict',r=>r.signals.push({kind:'ramură-de-acord',stems:[4],competingBeams:[99]}))
reject('head-beam-conflict',r=>r.signals.push({kind:'ramură-de-acord',stems:[99],competingBeams:[6]}))
reject('detached-head',r=>r.links.headStem[0].contact='detached')
for(const stage of ['detached-ring','paired-dots','detached-fork']){
	reject('detached-head',r=>{
		r.stems[0].headPoint=null
		r.stems[0].detachedEnd=[0,0]
		r.links.headStem[0].contact=stage
	})
}
console.log('rhythm-test OK')
