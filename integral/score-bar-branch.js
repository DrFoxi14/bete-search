'use strict'
// Only the local, conditional reading omits a proposed staff-row beam
// whose other possible ends are all beyond a common measure boundary.
function across(r){
	const result=[]
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	for(const s of r.stems){
		if(!s.freePoint||s.beams.length||s.beamCount||!s.alternatives?.length||
			!s.alternatives.every(a=>a.source==='grindă pe linie'))continue
		const signals=r.signals.filter(t=>t.kind==='grindă-ambiguă'&&t.stems?.includes(s.id))
		if(!signals.length||!signals.every(t=>t.stroke!=null&&t.stems.length>1))continue
		const peers=[...new Set(signals.flatMap(t=>t.stems).filter(i=>i!==s.id))]
		const witnesses=peers.map(id=>{
			const q=r.stems.find(t=>t.id===id)
			if(!q?.freePoint||s.staff!==q.staff)return null
			const bars=r.barlines.filter(b=>b.staves.includes(s.staff)&&(U(s.freePoint)-b.U)*(U(q.freePoint)-b.U)<0)
			return bars.length?{peer:id,bars:bars.map(t=>t.id)}:null
		})
		if(witnesses.length&&witnesses.every(Boolean))result.push({stem:s.id,witnesses})
	}
	return result
}
module.exports={across}
