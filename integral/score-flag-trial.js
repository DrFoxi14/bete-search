'use strict'
const {local}=require('./score-local')
// Retain the original blocked model. In this separate branch, an ambiguous
// stroke can only replace a competing note if its proposed owner takes the flag.
function flagTrial(r,m){
	const assumptions=[],vars=m.vars.slice(),open=[]
	for(const t of m.open){
		const signals=t.reason==='note-or-flag'&&t.range?r.signals.filter(s=>
			['pen-flag-return-tip','pen-flag-joint'].includes(s.source)&&s.kind==='steag-ambiguu'&&
			s.proof.other===t.ref&&s.proof.staff===t.staff&&!s.proof.peers.length):[]
		if(signals.length!==1){open.push(t);continue}
		const [{proof,flags}]=signals
		const claims=r.signals.filter(s=>s.kind==='steag-ambiguu'&&s.stems?.includes(proof.stem))
		if(claims.length!==1||claims[0]!==signals[0]){open.push(t);continue}
		const id=vars.findIndex(q=>q.kind==='stem'&&q.staff===t.staff&&q.ref===proof.stem)
		const v=vars[id]
		const bars=r.barlines.filter(b=>b.staves.includes(t.staff))
		if(!v||!flags||assumptions.some(a=>a.owner===v.ref)||!bars.some(b=>b.U<t.range[0])||!bars.some(b=>b.U>t.range[1])||
			bars.some(b=>t.range[0]<=b.U&&b.U<=t.range[1])||v.lo<t.range[0]||v.hi>t.range[1]){open.push(t);continue}
		const retained=v.retained.filter(i=>v.choices[i].flag===flags)
		if(!retained.length){open.push(t);continue}
		assumptions.push({owner:v.ref,alternative:t,flags})
		vars[id]={...v,retained}
	}
	if(!assumptions.length)return null
	const model=local(r,{...m,vars,open})
	model.assumptions.push('continuous-carriers-extend-boundaries','flag-instead-of-competing-note')
	return {assumptions,model,conditional:true,reconstructed:false}
}
module.exports={flagTrial}
