'use strict'
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r}=ctx
	for(const proof of detect(ctx,im)){
		for(const {head,mass} of proof.links){
			r.signals.push({kind:'punct-ambiguu',heads:[head],stems:[proof.stem],dots:1,hypothesis:true,
				items:[{kind:'masă',id:mass}],readings:['fără punct','1 punct'],proof:{...proof,masses:[mass]},
				note:'Pereche de componente izolate de o parte și de alta a liniei suplimentare. Durata rămâne deschisă.'})
		}
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('outer-chord-dots',advance)
