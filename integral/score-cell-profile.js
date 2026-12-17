'use strict'
function project(input,trial,contact='cell-profile'){
	if(!trial.claims.length)return input
	const r=input.relations,symbols=r.symbols.slice(),accidentalHead=r.links.accidentalHead.slice()
	let id=1+Math.max(-1,...symbols.map(t=>t.id))
	for(const proof of trial.claims){
		const {head,staff,kind,edges,sources}=proof
		if(!r.heads.some(t=>t.id===head&&t.staff===staff)||accidentalHead.some(t=>t.head===head)||
			symbols.some(s=>s.edges?.some(i=>edges.includes(i)))||
			new Set(sources).size<2||sources.some(i=>!r.symbols.some(s=>s.id===i&&s.kind===kind)))
			throw Error('Stale cell profile')
		// Incidence evidence can include staff traces. No exclusive pixel ownership.
		const source='page-'+contact
		symbols.push({id,staff,kind,source,edges,masses:proof.masses||[],strokes:[],hypothesis:true,sharedInk:true,proof})
		accidentalHead.push({symbol:id++,head,staff,source,contact,hypothesis:true,proof})
	}
	return {...input,relations:{...r,symbols,links:{...r.links,accidentalHead}}}
}
module.exports={project}
