'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {release}=require('./beam-record')
const fork=process.argv.includes('--fork')
const conflicts=fork?require('./ownership-fork').forks:require('./ownership').conflicts
const dir='data/int-results/integral-'+(fork?'fork':'ownership')
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-'+(fork?'ownership':'attachment')+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const changes=conflicts(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))
	for(const c of changes){
		const drop=i=>c.stems.includes(i),keep=i=>!drop(i)
		const stems=r.stems.filter(s=>drop(s.id)),head=r.heads.find(h=>h.id===c.head)
		const affected=r.heads.filter(h=>c.retained.includes(h.id))
		const links=r.links.headStem.filter(t=>drop(t.stemId))
		const signals=r.signals.filter(t=>t.stems?.some(drop)||t.heads?.includes(c.head))
		const before=structuredClone({stems,head,affected,links,signals,contacts:[]})
		r.stems=r.stems.filter(s=>keep(s.id))
		r.heads=r.heads.filter(h=>h!==head)
		r.links.headStem=r.links.headStem.filter(t=>keep(t.stemId))
		r.signals=r.signals.filter(t=>!signals.includes(t))
		for(const t of signals){
			const ids=t.stems?.filter(keep)||[]
			if(ids.length)r.signals.push({...t,stems:ids,...(t.heads?{heads:t.heads.filter(i=>i!==c.head)}:{})})
		}
		for(const key of ['unexplained','residual'])for(const [i,t] of r[key].entries()){
			if(!t.touches?.heads.includes(c.head)&&!t.touches?.stems.some(drop)&&!t.stemContacts?.some(t=>drop(t.stem)))continue
			before.contacts.push({key,i,prior:structuredClone(t)})
			if(t.touches){
				t.touches.heads=t.touches.heads.filter(i=>i!==c.head)
				t.touches.stems=t.touches.stems.filter(keep)
			}
			if(t.stemContacts)t.stemContacts=t.stemContacts.filter(t=>keep(t.stem))
		}
		for(const h of affected){
			h.stems=h.stems.filter(keep)
			h.duration=null
			h.hypothesis=true
			for(const s of r.stems.filter(s=>h.stems.includes(s.id)))s.hypothesis=true
		}
		const record={...c,before}
		;(r.ownershipConflicts??=[]).push(record)
		const releaseRecord={previous:{lineIds:stems.flatMap(s=>s.lineIds)}}
		release(ctx,[releaseRecord])
		c.released=record.released=releaseRecord.released
		r.signals.push({kind:'atribuire-ambiguă',heads:c.retained,stems:affected.flatMap(h=>h.stems),
			faces:c.proof.face===undefined?[]:[c.proof.face],conflict:r.ownershipConflicts.length-1,hypothesis:true})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
	fs.writeFileSync(dir+'/'+page+'.changes.json',JSON.stringify(changes))
}
