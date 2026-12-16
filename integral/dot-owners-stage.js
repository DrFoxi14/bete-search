'use strict'
const assert=require('assert/strict')
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r}=ctx
	for(const {stem,links} of detect(ctx,im)){
		const targets=r.signals.filter(t=>t.kind==='punct-ambiguu'&&t.stems?.includes(stem)&&
			links.every(p=>t.heads?.includes(p.head)&&t.items?.some(i=>i.kind==='masă'&&i.id===p.mass)))
		assert.equal(targets.length,1)
		assert(!targets[0].assignments)
		targets[0].assignments=links
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('dot-owners',advance)
