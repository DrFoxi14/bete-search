'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('beam-splice')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	for(const c of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const {headSide:id,beamSide:retired}=c
		const a=r.stems.find(s=>s.id===id),b=r.stems.find(s=>s.id===retired)
		const before={}
		const save=(field,items,predicate)=>{
			before[field]=structuredClone([...items.entries()].filter(([,t])=>predicate(t)))
			return before[field].map(([i])=>items[i])
		}
		save('stems',r.stems,s=>s===a||s===b)
		const heads=save('heads',r.heads,h=>a.heads.includes(h.id))
		const gaps=r.signals.filter(t=>['cap-prin-gol','tijă-curată-gol'].includes(t.kind)&&t.stems?.includes(id))
		const contacts=save('headStem',r.links.headStem,l=>l.stemId===id&&gaps.some(t=>!t.heads?.length||t.heads.includes(l.headId)))
		for(const l of contacts)Object.assign(l,{contact:'detached',hypothesis:true})
		const beams=save('beams',r.beams,t=>t.stems.includes(retired))
		const groups=save('beamGroups',r.beamGroups,t=>t.includes(retired))
		const links=save('beamStem',r.links.beamStem,t=>t.stemId===retired)
		const signals=save('signals',r.signals,t=>t.stems?.includes(retired)||t.near?.includes(retired)||t.near?.includes(id))
		const records=save('unexplained',r.unexplained,t=>t.touches?.stems?.includes(retired)||t.stemContacts?.some(z=>z.stem===retired)||(t.kind==='trăsătură'&&c.records.includes(t.id)))
		const replace=ids=>[...new Set(ids.map(i=>i===retired?id:i))]
		const [x1,y1]=a.headPoint,[x2,y2]=b.freePoint
		r.stems[r.stems.indexOf(a)]={id,staff:a.staff,lineId:a.lineId,lineIds:[...new Set([...a.lineIds,...b.lineIds])],
			x1,y1,x2,y2,headPoint:a.headPoint,freePoint:b.freePoint,dir:a.dir,heads:a.heads,beams:b.beams,
			beamCount:b.beamCount,alternatives:[...a.alternatives,...b.alternatives],hypothesis:true}
		r.stems.splice(r.stems.indexOf(b),1)
		for(const h of heads){h.duration=null;h.hypothesis=true}
		for(const beam of beams)beam.stems=replace(beam.stems)
		for(const q of groups)q.splice(0,q.length,...replace(q))
		for(const l of links){
			if(a.beams.includes(l.beamId))r.links.beamStem.splice(r.links.beamStem.indexOf(l),1)
			else l.stemId=id
		}
		for(const t of signals){
			if(t.stems)t.stems=replace(t.stems)
			if(t.near)t.near=replace(t.near).filter(i=>!t.stems?.includes(i))
			if(t.kind==='tijă-din-punte'&&t.head==='fără')t.head='prin îmbinare'
		}
		for(const t of records){
			if(t.kind!=='trăsătură'||!c.records.includes(t.id)){
				if(t.touches?.stems)t.touches.stems=replace(t.touches.stems)
				for(const z of t.stemContacts||[])if(z.stem===retired)z.stem=id
				continue
			}
			t.class='îmbinare-tijă'
			t.touches.stems=[id]
			t.stemContacts=[{stem:id,at:'corp'}]
		}
		r.signals.push({kind:'îmbinare-tijă',stems:[id],heads:a.heads,hypothesis:true,proof:c,before,
			items:records.filter(t=>t.kind==='trăsătură'&&c.records.includes(t.id)).map(t=>({kind:t.kind,id:t.id})),note:'Traseu comun fără bifurcații. Durata rămâne deschisă.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
