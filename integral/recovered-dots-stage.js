'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('recovered-dots')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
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
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
