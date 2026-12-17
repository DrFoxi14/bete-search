'use strict'
const {execFileSync}=require('node:child_process')
const engine=require('../test/parity/engine-cpp')
const {sequence}=require('./page-sequence')
const {shared}=require('./shared')
const {project}=require('./project')
function fromInk(im,onStage,id='page',onIssue){
	const {width,height,v}=im
	if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||
		!(v instanceof Uint8Array)||v.length!==width*height||v.some(x=>x!==0&&x!==255))throw Error('Expected binary ink, 255 on 0')
	engine.checkFresh()
	const sweep=JSON.parse(execFileSync('./data/integral',[width,height],{input:v,maxBuffer:v.length*16+65536}))
	if(sweep.flip===null)throw Error('Unresolved sweep axis')
	if(!sweep.groups){
		const fixed=require('./sweep-groups').fixedGroups(sweep.lines)
		onIssue?.({kind:'ambiguous-groups',fixed:fixed.size,total:sweep.lines.length})
	}
	const gray=Float32Array.from(v,x=>1-x/255)
	const graph=engine.runBatch([{id,image:{width,height,gray},opts:{binaryInk:true}}]).get(id)
	if(!graph.ok)throw Error(graph.error||'Incomplete primitive graph')
	// Timings are not evidence and would make identical pages serialize differently.
	delete graph.res.stats.msDetect
	delete graph.res.stats.msGroup
	delete graph.relations.stats.ms
	onStage?.('D5',graph)
	project(graph,shared(graph,im,sweep))
	// A later chord may append to a stem's heads. Saved observations must
	// remain independent, as they were at the JSON file boundaries.
	let snapshot=JSON.stringify(graph.relations)
	graph.relations=JSON.parse(snapshot)
	onStage?.('shared',graph)
	for(const {name,source} of sequence.slice(1)){
		const path='./'+source+(['continuity','pairs'].includes(source)?'':'-stage')
		require(path).advance(graph,im,name,sweep)
		const next=JSON.stringify(graph.relations)
		if(next!==snapshot)graph.relations=JSON.parse(next)
		snapshot=next
		onStage?.(name,graph)
	}
	return graph
}
module.exports={fromInk}
