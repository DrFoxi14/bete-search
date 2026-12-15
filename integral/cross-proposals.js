'use strict'
const {merged}=require('./merged-beams')
const {linkedBeams}=require('./linked-beam')
const {index}=require('./cross-index')
const {terminalGroups}=require('./terminal-mass')
const {shaftChains}=require('./shaft-chain')
const {chainGroups}=require('./beam-chain')
const {chain}=require('./row-chain')
const {cycles}=require('./cross-cycle')
function proposals(input,im){
	const graph=index(input)
	const candidates=[...cycles(graph,im),...chain(graph,im),...chainGroups(graph,im),...shaftChains(graph,im),...terminalGroups(graph,im),...linkedBeams(graph,im),...merged(graph,im)]
	const overlap=(a,b)=>a.some(i=>i!==undefined&&b.includes(i))
	const membersOf=p=>p.members??[p.anchor,p.unchanged,p.end,p.continuation]
	const evidence=p=>[p.line,p.link,p.carrier,p.shaft,p.extension,p.replace,...(p.lines||[]),...p.beams]
	return candidates.filter(p=>!candidates.some(q=>q!==p&&(overlap(membersOf(p),membersOf(q))||overlap(evidence(p),evidence(q)))))
}
module.exports={proposals}
