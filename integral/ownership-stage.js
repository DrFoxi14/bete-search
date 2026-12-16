'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {release}=require('./beam-record')
const turn=process.argv.includes('--rest-turn')
const rest=turn||process.argv.includes('--rest-hook')
const grid=process.argv.includes('--grid-cycle')
const fork=process.argv.includes('--fork')
const conflicts=turn?require('./rest-turn').turns:rest?require('./rest-hook').hooks:grid?require('./grid-cycle').grids:fork?require('./ownership-fork').forks:require('./ownership').conflicts
const dir='data/int-results/integral-'+(turn?'rest-turn':rest?'rest-hook':grid?'grid-cycle':fork?'fork':'ownership')
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-'+(turn?'rest-hook':rest?'grid-cycle':grid?'beam-junction':fork?'ownership':'attachment')+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const changes=conflicts(ctx,im)
	const first=r.symbols.length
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
	if(rest)for(const c of changes){
		if(c.pair&&c.head!==c.pair[0])continue
		const id=1+Math.max(-1,...r.symbols.map(t=>t.id))
		const {mass,arm,joint,shaft,up,down}=c.proof,edges=turn?[...up,...down]:[arm,...joint,...shaft]
		const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.length&&t.edges.every(i=>edges.includes(i))).map(t=>t.id)
		const conflict=r.ownershipConflicts.findIndex(t=>t.head===c.head&&t.proof.kind===c.proof.kind)
		const conflicts=c.pair?.map(head=>r.ownershipConflicts.findIndex(t=>t.head===head&&t.proof.kind===c.proof.kind))
		r.symbols.push({id,...(conflicts?{conflicts}:{}),kind:turn?'pauză-pătrime':'pauză-optime',staff:c.staff,edges,masses:[mass],strokes,conflict,hypothesis:true,duration:null,
			note:turn?'Două trasee își inversează ordinea la masa comună. Citirea anterioară rămâne în istoricul conflictului.':'Ramură de întoarcere și traseu separat peste portativ. Citirea ca notă rămâne în istoricul conflictului.'})
	}
	if(grid)for(const c of changes.filter(t=>t.stems[0]===t.owners[0])){
		const id=1+Math.max(-1,...r.symbols.map(t=>t.id))
		const {rim,masses}=c.proof
		const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.every(i=>rim.includes(i))&&t.edges.length).map(t=>t.id)
		const conflicts=r.ownershipConflicts.flatMap((t,i)=>c.owners.includes(t.stems[0])&&t.proof.kind==='grid-cycle'?[i]:[])
		r.symbols.push({id,kind:'diez',staff:c.staff,edges:rim,masses,strokes,conflicts,hypothesis:true,
			note:'Circuit cu patru trasee distincte. Apartenența la armură sau la o notă rămâne deschisă.'})
	}
	if(grid&&changes.length){
		const {link}=require('./grid-order')
		const {fragments}=require('./key-fragments')
		const {links,openings}=link(ctx,im,r.symbols.slice(first))
		r.links.accidentalHead.push(...links)
		const additions=fragments(openings).filter(f=>!r.keyFragments.some(t=>t.staff===f.staff))
		r.keyFragments.push(...additions)
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
	fs.writeFileSync(dir+'/'+page+'.changes.json',JSON.stringify(changes))
}
