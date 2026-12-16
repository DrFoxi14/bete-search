'use strict'
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r}=ctx
	for(const proof of detect(ctx,im)){
		const {head,mass}=proof
		r.signals.push({kind:'punct-ambiguu',heads:[head],stems:[proof.stem],dots:1,hypothesis:true,
			items:[{kind:'masă',id:mass}],readings:['fără punct','1 punct'],proof:{...proof,masses:[mass]},
			note:'Componente izolate distincte pe același spațiu exterior la două tije cu aceleași grinzi. Durata rămâne deschisă.'})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('peer-dots',advance)
