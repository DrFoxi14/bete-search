'use strict'
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input)
	for(const proof of detect(ctx,im)){
		ctx.r.signals.push({kind:'punct-pe-contur-ambiguu',heads:[proof.head],stems:[proof.stem],dots:1,hypothesis:true,
			items:[{kind:'lob',id:proof.mass,lobe:proof.lobe}],readings:['fără punct','1 punct'],proof,
			note:'Lob terminal separat de rând prin hârtie, cu două vârfuri distincte în conturul comun. Durata rămâne deschisă.'})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('row-lobe',advance)
