'use strict'
const {index}=require('./cross-index')
const {headers}=require('./header-order')
const {fragments}=require('./key-fragments')
function advance(input,im){
	const ctx=index(input)
	const candidates=headers(ctx,im)
	ctx.r.keyFragments=fragments(candidates)
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('key',advance)
