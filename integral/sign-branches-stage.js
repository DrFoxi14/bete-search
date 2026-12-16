'use strict'
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r}=ctx
	for(const c of detect(ctx,im)){
		const mark=r.symbols.find(t=>t.id===c.symbol)
		const link=r.links.accidentalHead.find(t=>t.symbol===c.symbol)
		const before={mark:{...mark},readings:link?.readings}
		Object.assign(mark,{kind:c.kind,hypothesis:true,branchProof:{before,c},note:'Ipoteză din ramurile circuitului de cerneală. Înălțimea rămâne neconfirmată.'})
		if(link)link.readings=[c.kind]
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('sign-branches',advance)
