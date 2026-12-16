'use strict'
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input)
	for(const proof of detect(ctx,im)){
		ctx.r.signals.push({kind:'punct-pe-ramură-ambiguu',heads:[proof.head],stems:[proof.stem],dots:1,hypothesis:true,
			items:[{kind:'ramură',id:proof.arm}],readings:['fără punct','1 punct'],proof,
			note:'Ramură terminală pe rândul care iese din cap. Durata rămâne deschisă.'})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('row-sprout',advance)
