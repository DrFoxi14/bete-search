'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {withdraw}=require('./withdraw-bar')
const {prior,name,detect}=require('./beam-stages').select('shaft-continuation')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const proof of detect(ctx,im)){
		const s=r.stems.find(t=>t.id===proof.stem)
		const before=withdraw(r,proof,s.id)
		before.stem=structuredClone(s)
		before.columns=[...r.columns.entries()].filter(([,t])=>proof.columns.includes(t.id))
		r.columns=r.columns.filter(t=>!proof.columns.includes(t.id))
		// x1..y2 describe the original segment. A chord between the
		// outer endpoints would discard the bend at the shared joint.
		s.lineIds.push(proof.line)
		s.hypothesis=true
		s.continuation={edges:proof.edges,start:proof.start,joint:proof.joint,head:null}
		r.signals.push({kind:'bară-sau-tijă',stems:[s.id],heads:[],proof,before,hypothesis:true,
			note:'Traseu continuu prin portativ. Capul lipsește din componentă. Puntea și limitele măsurilor rămân deschise.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
