'use strict'
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r}=ctx
	for(const c of detect(ctx,im)){
		for(const link of c.links){
			if(r.links.accidentalHead.some(t=>t.symbol===link.symbol))continue
			const kind=r.symbols.find(t=>t.id===link.symbol).kind
			const readings=kind==='becar-sau-diez'?['becar','diez']:[kind]
			r.links.accidentalHead.push({...link,readings,chord:c.stem,staff:c.staff,prior:c.prior,hypothesis:true})
		}
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('chord-signs',advance)
