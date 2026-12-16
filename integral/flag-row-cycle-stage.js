'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('flag-row-cycle')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	for(const p of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const i=r.signals.findIndex(q=>q.kind==='steag-ambiguu'&&q.stems.includes(p.stem))
		const s=r.stems.find(q=>q.id===p.stem),heads=r.heads.filter(h=>p.heads.includes(h.id))
		const before=structuredClone({signal:r.signals[i],stem:s,heads})
		for(const h of heads)Object.assign(h,{duration:null,hypothesis:true})
		s.hypothesis=true
		s.alternatives.push({beamCount:2,source:'steag'})
		const parts=p.parts.map((a,k)=>({kind:'steag-ambiguu',hypothesis:true,source:name,stems:[p.stem],heads:p.heads,
			flags:k+1,items:before.signal.items.filter(u=>a.items.includes(u.id)),proof:p,
			readings:['fără steag','1 steag','2 steaguri'],requires:k?[1]:[],
			note:'Brațe distincte legate prin rând. Al doilea nivel depinde de primul. Durata rămâne deschisă.'}))
		r.signals[i]={...parts[0],before}
		r.signals.push(parts[1])
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
