'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('gap-chord')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	for(const p of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const {keep,drop,heads,line}=p,before={}
		const owns=i=>i===keep||i===drop
		const save=(field,test)=>{
			const entries=[...(r.links[field]||r[field]).entries()].filter(([,t])=>test(t))
			before[field]=structuredClone(entries)
			return entries.map(([,t])=>t)
		}
		const stems=save('stems',s=>owns(s.id)),start=g.nodes[p.start],tip=g.nodes[p.tip]
		const merged={id:keep,staff:stems[0].staff,lineId:line,lineIds:[line],heads,beams:[],beamCount:0,
			headPoint:[start.x,start.y],freePoint:[tip.x,tip.y],x1:start.x,y1:start.y,x2:tip.x,y2:tip.y,
			hypothesis:true,alternatives:stems.flatMap(s=>s.alternatives||[])}
		r.stems=r.stems.filter(s=>s.id!==drop).map(s=>s.id===keep?merged:s)
		for(const h of save('heads',h=>heads.includes(h.id)))Object.assign(h,{stems:[keep],hypothesis:true,duration:null})
		for(const t of save('headStem',t=>owns(t.stemId)))Object.assign(t,{stemId:keep,hypothesis:true,contact:name})
		for(const t of save('signals',t=>t.kind==='steag-ambiguu'&&t.stems?.includes(keep)))t.heads=heads
		for(const field of ['unexplained','residual','disagree']){
			for(const t of save(field,t=>t.touches?.stems?.includes(drop)||t.stemContacts?.some(z=>z.stem===drop)||t.assignedStem===drop)){
				if(t.touches?.stems)t.touches.stems=[...new Set(t.touches.stems.map(i=>i===drop?keep:i))]
				if(t.assignedStem===drop)t.assignedStem=keep
				if(t.stemContacts){
					const contacts=t.stemContacts.map(q=>q.stem===drop?{...q,stem:keep,at:q.at==='liber'?'corp':q.at}:q)
					t.stemContacts=contacts.filter((q,i)=>contacts.findIndex(z=>z.stem===q.stem&&z.at===q.at)===i)
				}
			}
		}
		r.signals.push({kind:'acord-pe-traseu',stems:[keep],heads,staves:[merged.staff],hypothesis:true,proof:p,before,
			note:'Traseu unic prin masele capetelor. Durata rămâne deschisă pentru tot acordul.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
