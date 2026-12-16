'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('repeat-pairs')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const proof of detect(ctx,im)){
		const items=proof.pairs.flatMap(p=>p.marks)
		for(const q of proof.boundary.incomplete)items.push({kind:'masă',id:q.mass,unpaired:true})
		const before=[]
		for(const [i,t] of r.signals.entries()){
			if(t.kind!=='punct-ambiguu'||!t.items.some(q=>items.some(j=>j.kind===q.kind&&j.id===q.id)))continue
			before.push([i,t])
			r.signals[i]={kind:'lectură-revizuită',priorKind:t.kind,heads:t.heads,stems:t.stems,hypothesis:true}
		}
		r.signals.push({kind:'perechi-de-repetiție',proof,items,before,hypothesis:true,
			note:proof.boundary.incomplete.length?'Punct izolat pe un portativ al sistemului. Pereche incompletă, redare deschisă.':
				proof.boundary.outer!=null?'Traseu exterior la bara terminală. Redarea rămâne deschisă.':
				proof.joined.length?'Pereche opusă cu cerneală comună. Separarea punctelor și redarea rămân deschise.':proof.shared?'Perechi la segmente ale aceleiași bare terminale. A doua bară și redarea rămân deschise.':'Perechi de puncte la bara dublă. Întinderea repetiției și ordinea de redare rămân deschise.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
