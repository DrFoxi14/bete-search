'use strict'
const {index}=require('./cross-index')
const {choices,apply}=require('./mass-choice')
function advance(input,im){
	const ctx=index(input)
	const changes=choices(ctx,im)
	for(const c of changes)apply(ctx,c)
	return changes
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('mass',advance)
