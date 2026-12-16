'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('paired-chord-arms')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const p of detect(ctx,im)){
		const stems=p.parts.map(q=>q.stem),heads=[]
		const records=r.unexplained.filter(u=>u.kind==='trăsătură'&&(p.records.includes(u.id)||p.ledger.includes(u.id)))
		const before=structuredClone({stems:r.stems.filter(s=>stems.includes(s.id)),
			heads:r.heads.filter(h=>h.stems.some(i=>stems.includes(i))),records})
		for(const part of p.parts){
			const s=r.stems.find(s=>s.id===part.stem),id=1+Math.max(...r.heads.map(h=>h.id))
			const pts=part.body.flatMap(i=>g.edges.find(e=>e.id===i).points)
			const samples=[...new Set(pts.map(([x,y])=>Math.round(x)+im.width*Math.round(y)))].sort((a,b)=>a-b)
			const xs=samples.map(i=>i%im.width),ys=samples.map(i=>Math.floor(i/im.width))
			const mean=a=>a.reduce((n,k)=>n+k,0)/a.length
			const extent=a=>(Math.max(...a)-Math.min(...a)+1)/r.frame.S
			const choices=r.signals.find(t=>t.kind==='portativ-ambiguu'&&t.stems?.includes(s.id))?.staves
			const staff=choices?{staff:null,staffChoices:choices}:{staff:s.staff}
			for(const h of r.heads.filter(q=>s.heads.includes(q.id)))Object.assign(h,{duration:null,hypothesis:true})
			r.heads.push({id,x:mean(xs),y:mean(ys),size:[extent(xs),extent(ys)],...staff,stems:[s.id],
				hypothesis:true,duration:null,alternatives:[{fill:'unresolved'}]})
			heads.push(id)
			s.heads.push(id)
			s.hypothesis=true
			s.branchContacts=[...(s.branchContacts||[]),{head:id,node:part.root}]
			r.links.headStem.push({stemId:s.id,headId:id,contact:name,hypothesis:true})
			if(part===p.parts[0])for(const u of records.filter(u=>p.ledger.includes(u.id))){
				u.ledgerHeads=[id]
				u.touches.heads=[id]
				u.hypothesis=true
			}
			for(const u of records.filter(u=>u.edges.some(i=>part.body.includes(i)))){
				u.touches.heads=[id]
				delete u.class
				delete u.ledgerHeads
			}
		}
		if(p.loop!=null)r.signals.push({kind:'ramură-de-acord',heads,stems,before,proof:p,hypothesis:true,
			reservedLines:[p.line],note:'Ramură liberă la o buclă pe portativ. Poate aparține unui acord sau unei grinzi. Umplerea și durata rămân deschise.'})
		else r.signals.push({kind:'ramuri-pereche',heads,stems,before,proof:p,hypothesis:true,
			note:'Ramuri între portativ și extremitățile celor două tije. Apartenența muzicală și durata rămân condiționate.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
