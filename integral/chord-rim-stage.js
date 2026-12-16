'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('chord-rim')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{g,r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const c of detect(ctx,im)){
		const {stem,head,retired,detached}=c,before={}
		const old=i=>detached!=null&&i===detached
		const edit=(field,select,change)=>{
			const list=r.links[field]||r[field]
			const entries=[...list.entries()].filter(([,t])=>select(t))
			before[field]=structuredClone(entries)
			for(const [i,t] of entries.reverse()){
				const next=change(t)
				if(next)list[i]=next
				else list.splice(i,1)
			}
		}
		edit('heads',h=>old(h.id)||h.id===head,h=>{
			if(!old(h.id))return {...h,stems:[stem],duration:null,hypothesis:true,rim:c.rim}
		})
		const h=r.heads.find(t=>t.id===head)
		edit('stems',s=>s.id===retired||s.id===stem,s=>{
			if(s.id===retired)return
			if(detached==null)return s
			// The old staff-relative coordinates and direction belonged to
			// the disconnected reading. Preserve them only in the archive.
			const {u,vTop,vBottom,length,...shaft}=s
			return {...shaft,heads:[head],headPoint:s.freePoint,freePoint:s.headPoint,dir:null,staff:h.staff,hypothesis:true}
		})
		edit('headStem',t=>t.stemId===retired||old(t.headId),t=>{
			if(old(t.headId))return {headId:head,stemId:stem,hypothesis:true,contact:name}
		})
		edit('signals',t=>t.stems?.includes(retired)||t.heads?.some(old),t=>{
			// A possible beam on the staff belongs to the old junction,
			// never to the external shaft at the opposite side of the head.
			if(c.conflict!=null&&t.kind==='grindă-ambiguă')return {...t,stems:t.stems.filter(i=>i!==retired),
				rimAlternative:{head,node:c.conflict,arc:c.arc},hypothesis:true}
			if(!t.heads?.some(old))return {...t,stems:[...new Set(t.stems.map(i=>i===retired?stem:i))]}
		})
		for(const field of ['unexplained','residual']){
			edit(field,t=>t.touches?.stems?.includes(retired)||t.stemContacts?.some(z=>z.stem===retired)||t.ledgerHeads?.some(old),t=>{
				if(t.touches?.stems)t.touches.stems=t.touches.stems.filter(i=>i!==retired)
				if(t.stemContacts)t.stemContacts=t.stemContacts.filter(z=>z.stem!==retired)
				if(t.ledgerHeads?.some(old)){
					t.ledgerHeads=t.ledgerHeads.filter(i=>!old(i))
					if(!t.ledgerHeads.length&&t.class==='linie-suplimentară')delete t.class
				}
				return t
			})
		}
		r.signals.push({kind:'contur-de-cap',heads:[head],stems:[stem],proof:c,before,hypothesis:true,
			note:'Fragment inclus în conturul închis al capului. Atribuirile concurente sunt arhivate. Umplerea și durata rămân deschise.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
