'use strict'
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r}=ctx
	for(const proof of detect(ctx,im)){
		const dots=proof.masses.length
		r.signals.push({kind:'punct-ambiguu',heads:[proof.head],stems:proof.contextStems||[proof.stem],dots,
			items:proof.masses.map(id=>({kind:'masă',id})),readings:['fără punct',dots===1?'1 punct':dots+' puncte'],proof,
			note:proof.contextStems?'Punct posibil la un singur cap comun. Cele două tije indică doar contextul. Atribuirea pe voci rămâne deschisă.':
				proof.node!=null?'Capul atinge rândul care separă cele două spații. Durata rămâne deschisă.':
				proof.ports?'Masa de pe rând este legată direct de cap. Durata rămâne deschisă.':
				proof.ledgers?'Masa izolată urmează liniile suplimentare ale capului. Durata rămâne deschisă.':
				proof.base?'Ordinea coloanelor de puncte se repetă la ambele capete. Durata rămâne deschisă.':'O singură masă izolată după capul recuperat, în același spațiu. Durata rămâne deschisă.'})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('recovered-dots',advance)
