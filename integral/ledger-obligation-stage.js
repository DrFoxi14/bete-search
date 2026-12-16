'use strict'
const {index}=require('./cross-index')
function advance(input,im,step,sweep,log){
	const {name,detect}=require('./beam-stages').describe(step)
	const {merge,reconcile}=require('./'+name)
	const ctx=index(input)
	for(const proof of detect(ctx,im)){
		log?.(proof)
		merge(ctx,proof)
	}
	reconcile?.(ctx.r)
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('ledger-obligation',advance)
