'use strict'
const {projection}=require('./rhythm-graph')
const {junctions}=require('./beam-junctions')
const {contours}=require('./fill-contours')

// Musical implications, conditional on one chord with one base value.
// Never replace a visual alternative, assign a voice or set duration.
function readings(r,proofs){
	const out=[]
	for(const proof of proofs){
		const s=r.stems.find(s=>s.id===proof.stem)
		if(!s||s.beams.length||s.beamCount!==0||s.alternatives?.length)continue
		if(r.beams.some(b=>b.stems.includes(s.id))||r.links.beamStem.some(q=>q.stemId===s.id)||
			r.beamGroups.some(a=>a.includes(s.id)))continue
		const signals=r.signals.filter(t=>t.stems?.includes(s.id)||t.heads?.some(i=>s.heads.includes(i)))
		if(signals.some(t=>['cap-sau-acord','cap-sau-steag','steag-ambiguu','grindă-ambiguă','contradicție-umplere'].includes(t.kind)))continue
		const hs=proof.parts.map(q=>r.heads.find(h=>h.id===q.head))
		if(hs.length!==s.heads.length||hs.some(h=>!h||!s.heads.includes(h.id)))continue
		if(!hs.every(h=>h.id===proof.anchor?h.hollow===true:h.alternatives.some(a=>a.fill==='gol')))continue
		const warnings=[...new Set(signals.map(t=>t.kind))].sort()
		out.push({proof,assumptions:['single-chord','independent-hollow-contours'],warnings,
			heads:hs.map(h=>h.id).sort((a,b)=>a-b),fill:'gol',duration:null,status:'conditional'})
	}
	return out
}
function extend(ctx,im,prior){
	const {r}=ctx
	const known=new Set(prior.groups.flatMap(g=>g.members))
	const fresh=projection({stems:[],beams:[]},r).groups.filter(g=>!g.members.some(i=>known.has(i)))
	const proofs=junctions(ctx,im,fresh)
	const extra=proofs.map(proof=>{
		const group=fresh.find(g=>g.members.includes(proof.sites[0].stem))
		return {...group,junctions:proof}
	})
	const groups=[...prior.groups,...extra]
	const chords=readings(r,contours(ctx,im))
	return {...prior,groups,chords}
}
module.exports={extend,readings}
