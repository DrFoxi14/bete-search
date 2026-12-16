'use strict'
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input)
	for(const proof of detect(ctx,im)){
		ctx.r.signals.push({kind:'punct-pe-ramură-ambiguu',heads:[proof.head],stems:[proof.stem],dots:1,hypothesis:true,
			items:[{kind:'trăsătură',id:proof.stroke}],readings:['fără punct','1 punct'],proof,
			note:'Ramură liberă pe rândul care trece prin cap. Durata rămâne deschisă.'})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('row-tip',advance)
