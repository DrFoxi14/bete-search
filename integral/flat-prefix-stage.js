'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('flat-prefix')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const c of detect(ctx,im)){
		const {heads,stems,staff}=c,before={}
		const touches=(xs,ids)=>xs?.some(i=>ids.includes(i))
		function save(field,test,remove=false){
			const list=r.links[field]||r[field]
			const entries=[...list.entries()].filter(([,t])=>test(t))
			before[field]={entries:structuredClone(entries),remove}
			if(remove)for(const [i] of entries.slice().reverse())list.splice(i,1)
			return entries.map(([,t])=>t)
		}
		save('heads',h=>heads.includes(h.id),true)
		save('stems',s=>stems.includes(s.id),true)
		save('headStem',t=>stems.includes(t.stemId),true)
		save('signals',t=>touches(t.stems,stems)||touches(t.heads,heads),true)
		for(const field of ['unexplained','residual','disagree']){
			const affected=save(field,t=>touches(t.touches?.heads,heads)||touches(t.touches?.stems,stems)||t.stemContacts?.some(z=>stems.includes(z.stem)))
			for(const t of affected){
				if(t.touches){
					t.touches.heads=t.touches.heads.filter(i=>!heads.includes(i))
					t.touches.stems=t.touches.stems.filter(i=>!stems.includes(i))
				}
				if(t.stemContacts)t.stemContacts=t.stemContacts.filter(z=>!stems.includes(z.stem))
			}
		}
		const members=[]
		for(const {edges,masses,rows} of c.members){
			const id=1+Math.max(-1,...r.symbols.map(t=>t.id))
			const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.length&&t.edges.every(i=>edges.includes(i))).map(t=>t.id)
			r.symbols.push({id,staff,kind:c.accidental||'bemol',edges,masses,strokes,hypothesis:true})
			members.push({symbol:id,rows})
		}
		r.keyFragments.push({staff,clef:c.clef,peers:c.peers,members,hypothesis:true,complete:null,key:null})
		r.signals.push({kind:'fragment-de-armură',staff,proof:c,before,hypothesis:true,
			note:`Ordinea semnelor se repetă ${c.accidental==='diez'?'pe portative diferite':'după chei diferite'}. Tonalitatea și completitudinea armurii rămân deschise.`})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
