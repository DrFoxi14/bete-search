'use strict'
// The staff assigned to the shaft can differ from the staff of its heads.
// Trace the complete reciprocal component before using head consensus
// for accidental ownership. Never change the staff of a stem in the score.
function consensus(r,start){
	const stems=new Set([start.id]),beams=new Set(),heads=new Set()
	let staff
	for(const id of stems){
		const s=r.stems.find(t=>t.id===id)
		if(!s?.heads.length||!s.beams?.length)return
		if(r.heads.some(h=>h.stems.includes(id)!==s.heads.includes(h.id)))return
		for(const i of s.heads){
			const h=r.heads.find(t=>t.id===i)
			if(!h||h.stems.length!==1||h.stems[0]!==id||heads.has(i))return
			if(!heads.size)staff=h.staff
			if(staff!==h.staff)return
			heads.add(i)
		}
		if(r.beams.some(b=>b.stems.includes(id)!==s.beams.includes(b.id)))return
		for(const i of s.beams){
			const b=r.beams.find(t=>t.id===i)
			if(!b?.stems.includes(id)||r.stems.some(t=>t.beams?.includes(i)&&!b.stems.includes(t.id)))return
			beams.add(i)
			for(const j of b.stems)stems.add(j)
		}
	}
	if(stems.size<2||staff===start.staff||!r.staves.some(t=>t.id===staff))return
	return {staff,stems:[...stems],beams:[...beams],heads:[...heads]}
}
function forSigns(r){
	const evidence=new Map()
	const stems=r.stems.map(s=>{
		if(!s.beams?.length||!s.heads.length||r.heads.find(h=>h.id===s.heads[0])?.staff===s.staff)return s
		const proof=consensus(r,s)
		if(!proof)return s
		evidence.set(s.id,proof)
		return {...s,staff:proof.staff}
	})
	return {view:{...r,stems},evidence}
}
module.exports={consensus,forSigns}
