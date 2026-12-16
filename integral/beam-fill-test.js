'use strict'
const assert=require('node:assert/strict')
const {diagnose,repairs}=require('./beam-fill-conflicts')
const {joint}=require('./joint-rhythm')
const {projection}=require('./rhythm-graph')
// Exhaust every bipartite graph on three heads and three beams.
// Check minimality by deleting each chosen vertex in turn.
const ids=[0,1,2]
let checks=0
for(let mask=1;mask<512;mask++){
	const conflicts=ids.flatMap(head=>ids.filter(beam=>mask&(1<<(3*head+beam))).map(beam=>({head,beam})))
	const bars=ids.map(id=>({id,stems:conflicts.filter(c=>c.beam===id).map(c=>c.head)}))
	const covers=k=>conflicts.every(c=>k&(1<<c.head|8<<c.beam))
	const oracle=[]
	for(let k=0;k<64;k++)if(covers(k)&&![1,2,4,8,16,32].some(bit=>k&bit&&covers(k^bit)))oracle.push(k)
	for(const order of [conflicts,[...conflicts].reverse()]){
		const actual=repairs(order,bars).map(t=>{
			assert.equal(t.duration,null)
			assert.deepEqual(t.lost,bars.filter(b=>t.remove.includes(b.id)).flatMap(b=>b.stems.map(i=>[i,b.id])))
			return t.full.reduce((a,i)=>a|(1<<i),0)|t.remove.reduce((a,i)=>a|(8<<i),0)
		})
		assert.deepEqual(actual.sort((a,b)=>a-b),oracle)
		checks++
	}
}
const r={heads:ids.map(id=>({id,stems:[id],hollow:id!==1})),
	stems:ids.map(id=>({id,heads:[id],beams:[1],beamCount:1})),
	beamGroups:[ids],beams:[{id:1,lineId:9,stems:ids}],signals:[],
	links:{headStem:ids.map(i=>({headId:i,stemId:i})),beamStem:ids.map(i=>({beamId:1,stemId:i}))}}
const before=structuredClone(r)
const group=()=>projection({stems:[],beams:[]},r).groups[0]
const g=group()
assert.equal(joint(r,g),null)
assert.deepEqual(g.events,[])
const result=diagnose(r,g,'3/2')
assert.deepEqual(result.reading.requiredFull,[0,2])
assert.equal(result.reading.status,'conditional')
assert.equal(result.repairs.length,2)
assert.equal(diagnose(r,g,'1/2').reading.reason,'incompatible-span')
assert.equal(diagnose(r,{...g,issues:[...g.issues,'punte-deschisă']}).reading,null)
assert.deepEqual(r,before)
r.links.headStem.pop()
assert.equal(diagnose(r,group()).status,'invalid-incidence')
console.log({checks})
