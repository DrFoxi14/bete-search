'use strict'
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r,g}=ctx
	const conflicts=r.ownershipConflicts||[]
	let stem=Math.max(-1,...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
	let head=Math.max(-1,...r.heads.map(h=>h.id),...conflicts.map(t=>t.head))
	for(const proof of detect(ctx,im)){
		const {staff,line,tip,root}=proof
		const {x:x1,y:y1}=g.nodes[tip],{x:x2,y:y2}=g.nodes[root]
		const points=proof.headEdge==null?null:g.edges.find(e=>e.id===proof.headEdge).points
		const {x,y}=points?{
			x:points.reduce((sum,p)=>sum+p[0],0)/points.length,
			y:points.reduce((sum,p)=>sum+p[1],0)/points.length
		}:g.masses[proof.head]
		const records=r.unexplained.filter(u=>u.kind==='masă'?[proof.head,proof.flag].includes(u.id):
			u.kind==='trăsătură'&&(proof.records.includes(u.id)||proof.headStroke===u.id))
		const before=structuredClone(records)
		stem++
		head++
		r.stems.push({id:stem,lineId:line,lineIds:[line],staff,x1,y1,x2,y2,headPoint:[x1,y1],freePoint:[x2,y2],
			detachedEnd:tip,heads:[head],beams:[],beamCount:0,hypothesis:true,alternatives:[{beamCount:1,source:'steag'}]})
		r.heads.push({id:head,...(points?{edges:[proof.headEdge]}:{mass:proof.head}),x,y,staff,stems:[stem],size:[0,0],duration:null,hypothesis:true,
			alternatives:[{fill:'unresolved'}]})
		r.links.headStem.push({stemId:stem,headId:head,contact:'detached',hypothesis:true})
		for(const u of records){
			if(u.kind==='masă'&&u.id===proof.head)u.touches.heads.push(head)
			else if(u.kind==='trăsătură'&&u.id===proof.headStroke){
				u.touches.heads.push(head)
				delete u.class
			}
			else{
				u.touches.stems.push(stem)
				if(u.kind==='trăsătură')u.assignedStem=stem
				else u.stemContacts.push({stem,at:'liber'})
			}
		}
		r.signals.push({kind:'steag-ambiguu',source:name,stems:[stem],heads:[head],proof,before,hypothesis:true,
			flags:1,items:[{kind:'masă',id:proof.flag},{kind:'trăsătură',id:proof.arm}],readings:['fără steag','1 steag'],
			note:'Masă la capătul liber și cap separat de tijă la extremitatea opusă. Durata și umplerea rămân deschise.'})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('flag-shaft-gap',advance)
