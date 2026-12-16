'use strict'
const {index}=require('./cross-index')
const {signs}=require('./accidental-cycle')
const {associate}=require('./accidental-order')
function advance(input,im){
	const ctx=index(input),{r}=ctx
	const evidence=signs(ctx,im)
	const links=associate(ctx,evidence)
	for(const t of evidence){
		const s=r.symbols.find(s=>s.id===t.symbol)
		t.prior=structuredClone(s)
		if(s.kind!==t.kind){
			s.kind=t.kind
			s.hypothesis=true
			s.note='Contur cu două ramuri distincte. Interpretarea ca becar rămâne condiționată de segmentare.'
		}
	}
	r.accidentalEvidence=evidence
	r.links.accidentalHead=links
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('accidental',advance)
