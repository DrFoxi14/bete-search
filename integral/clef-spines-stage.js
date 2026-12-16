'use strict'
const {index}=require('./cross-index')
const {withdraw}=require('./withdraw-bar')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r}=ctx
	for(const proof of detect(ctx,im)){
		const c=r.symbols.find(t=>t.id===proof.symbol)
		const before=withdraw(r,proof)
		before.symbol=structuredClone(c)
		before.columns=[...r.columns.entries()].filter(([,t])=>proof.columns.includes(t.id))
		r.columns=r.columns.filter(t=>!proof.columns.includes(t.id))
		c.edges.push(...proof.body)
		c.spine={line:proof.line,hypothesis:true}
		r.signals.push({kind:'bară-sau-cheie',symbol:c.id,staff:c.staff,proof,before,
			reservedLines:[proof.line],hypothesis:true,
			note:'Trăsătura inițială are contacte comune cu cheia Do pe rândurile interioare. Limita inițială rămâne deschisă.'})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('clef-spines',advance)
