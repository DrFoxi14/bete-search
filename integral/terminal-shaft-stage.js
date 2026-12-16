'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('terminal-shaft')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const c of detect(ctx,im)){
		const id=c.members.at(-1),retired=c.members.slice(0,-1),owns=i=>c.members.includes(i)
		const before={}
		const save=(field,items,predicate)=>{
			before[field]=structuredClone([...items.entries()].filter(([,t])=>predicate(t)))
			return before[field].map(([i])=>items[i])
		}
		const stems=save('stems',r.stems,s=>owns(s.id))
		const heads=save('heads',r.heads,h=>c.internal.includes(h.id)||h.id===c.terminal)
		save('links',r.links.headStem,t=>retired.includes(t.stemId))
		const signals=save('signals',r.signals,t=>t.stems?.some(owns)||t.near?.some(owns))
		const records=save('records',r.unexplained,t=>t.touches?.stems?.some(owns)||t.stemContacts?.some(z=>owns(z.stem)))
		const terminal=stems.find(t=>t.id===id),first=stems.find(t=>t.id===c.members[0])
		const [x1,y1]=terminal.headPoint,[x2,y2]=first.freePoint
		r.stems=r.stems.filter(s=>!retired.includes(s.id))
		r.stems[r.stems.indexOf(terminal)]={id,lineId:c.line,lineIds:[c.line],staff:terminal.staff,
			headPoint:[x1,y1],freePoint:[x2,y2],x1,y1,x2,y2,dir:terminal.dir,heads:[c.terminal],
			beams:[],beamCount:0,alternatives:[],hypothesis:true}
		r.links.headStem=r.links.headStem.filter(t=>!retired.includes(t.stemId))
		for(const h of heads){
			h.duration=null
			h.hypothesis=true
			if(h.id!==c.terminal)h.stems=[]
		}
		const replace=ids=>[...new Set(ids.map(i=>owns(i)?id:i))]
		for(const t of signals){
			if(t.stems)t.stems=replace(t.stems)
			if(t.near)t.near=replace(t.near).filter(i=>!t.stems?.includes(i))
			if(t.kind==='umplere-ambiguă'&&t.heads?.every(i=>c.internal.includes(i)))t.stems=[]
			if(t.kind==='punte-deschisă'&&t.stems?.length===1){
				t.kind='joncțiune-internă'
				t.note='Capetele presupuse libere sunt o joncțiune pe aceeași trăsătură.'
			}
		}
		for(const t of records){
			if(t.touches?.stems)t.touches.stems=replace(t.touches.stems)
			if(t.stemContacts?.some(z=>owns(z.stem))){
				t.stemContacts=t.stemContacts.filter(z=>!owns(z.stem))
				t.stemContacts.push({stem:id,at:'corp'})
			}
		}
		r.signals.push({kind:'tijă-prin-joncțiuni',stems:[id],heads:[c.terminal,...c.internal],proof:c,before,hypothesis:true,
			note:'Traseu unic până la circuitul terminal. Contactele intermediare și duratele rămân nedecise.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
