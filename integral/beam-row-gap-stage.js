'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('beam-row-gap')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	for(const c of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const s=r.stems.find(t=>t.id===c.stem)
		const before=structuredClone({stem:s})
		const id=1+Math.max(-1,...r.heads.map(t=>t.id),...(r.ownershipConflicts||[]).map(t=>t.head))
		r.heads.push({id,x:c.x,y:c.y,staff:s.staff,stems:[s.id],size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]})
		r.links.headStem.push({headId:id,stemId:s.id,contact:c.source,hypothesis:true})
		s.heads.push(id)
		s.hypothesis=true
		const t=r.unexplained.find(t=>t.kind==='masă'&&t.id===c.mass)
		if(t){
			before.record=structuredClone(t)
			t.touches.heads.push(id)
		}
		r.signals.push({kind:'cap-ambiguu',heads:[id],stems:[s.id],proof:c,before,hypothesis:true,
			items:[{kind:'masă',id:c.mass}],note:'Masa este separată de tijă. Umplerea și durata rămân deschise.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
