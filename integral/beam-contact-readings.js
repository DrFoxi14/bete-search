'use strict'
const {joint}=require('./joint-rhythm')
const {asHook}=require('./beam-mass-span')
const {projection}=require('./rhythm-graph')
// Keep the graph supporting each count vector. A count alone cannot
// distinguish shortening a beam from removing the whole beam.
function contactReadings(r,group,closures,target=null){
	const options=r.signals.filter(t=>t.source==='beam-mass-span'&&t.stems.some(i=>group.members.includes(i)))
		.flatMap(t=>t.proof.alternatives)
	return options.map(option=>{
		const next={...r,stems:structuredClone(r.stems),beams:structuredClone(r.beams),links:{...r.links}}
		asHook(next,option)
		const alt=projection({stems:[],beams:[]},next,closures).groups.find(t=>t.members.join()===group.members.join())
		if(!alt)throw Error('Component changed during hook projection')
		return {option,reading:joint(next,alt,target)}
	})
}
module.exports={contactReadings}
