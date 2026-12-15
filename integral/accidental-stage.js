'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {signs}=require('./accidental-cycle')
const {associate}=require('./accidental-order')
const dir='data/int-results/integral-accidental'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-return/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const evidence=signs(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))
	const links=associate(ctx,evidence)
	for(const t of evidence){
		const s=r.symbols.find(s=>s.id===t.symbol)
		t.prior=structuredClone(s)
		if(s.kind!==t.kind){
			s.kind=t.kind
			s.hypothesis=true
			s.note='Contur cu două ramuri distincte. Interpretarea ca becar rămâne condiționată de segmentare.'
		}
	}
	r.accidentalEvidence=evidence
	r.links.accidentalHead=links
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
