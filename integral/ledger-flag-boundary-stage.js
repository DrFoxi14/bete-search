'use strict'
const {index}=require('./cross-index')
const {merge}=require('./ledger-flag-boundary')
function advance(input,im,step,sweep,log){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input)
	for(const proof of detect(ctx,im)){
		log?.(proof)
		merge(ctx,proof)
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('ledger-flag-boundary',advance)
