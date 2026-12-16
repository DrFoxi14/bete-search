'use strict'
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r}=ctx
	for(const proof of detect(ctx,im)){
		const {head,masses:[mass]}=proof
		r.signals.push({kind:'punct-ambiguu',heads:[head],stems:[proof.stem],dots:1,hypothesis:true,
			items:[{kind:'masă',id:mass}],readings:['fără punct','1 punct'],proof,
			note:'Componentă între două note unite prin grindă, izolată sau traversată de rândul comun. Durata rămâne deschisă.'})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('span-dots',advance)
