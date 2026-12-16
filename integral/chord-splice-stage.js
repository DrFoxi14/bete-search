'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('chord-splice')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{g,r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const c of detect(ctx,im)){
		const {proof:p,stem,retired,heads,staff,beam}=c,before={}
		const drop=i=>retired.includes(i),owns=i=>i===stem||drop(i)
		const replace=ids=>[...new Set(ids.map(i=>drop(i)?stem:i))]
		const save=(field,test)=>{
			const list=r.links[field]||r[field],entries=[...list.entries()].filter(([,t])=>test(t))
			before[field]=structuredClone(entries)
			return entries.map(([,t])=>t)
		}
		const stems=save('stems',t=>owns(t.id))
		const [bar]=save('beams',t=>t.id===beam)
		const id=1+Math.max(...r.beams.map(t=>t.id))
		const xy=v=>[g.nodes[v].x,g.nodes[v].y]
		const extent=(v,w)=>({x1:g.nodes[v].x,y1:g.nodes[v].y,x2:g.nodes[w].x,y2:g.nodes[w].y})
		const tips=p.leaves.map(i=>g.edges.find(e=>e.id===i)).map(e=>e.a===p.joint?e.b:e.a)
		Object.assign(bar,extent(p.far,p.primary),{lineId:p.main[0],lineIds:p.main,strokes:[],hypothesis:true,edges:p.long})
		r.beams.push({id,kind:'linie',lineId:p.short,lineIds:[p.short],massIds:[],stems:[stem],strokes:[],edges:p.leaves,hypothesis:true,...extent(...tips)})
		r.links.beamStem.push({stemId:stem,beamId:id,hypothesis:true})
		// x1..y2 describe the original straight segment only. The composite
		// follows the edges in order, crossing the mass before the final edge.
		const {x1,y1,x2,y2}=stems.find(t=>t.id===stem)
		const joined={id:stem,staff,lineId:p.line,lineIds:[p.line],x1,y1,x2,y2,
			composite:{extent:extent(p.primary,p.last),mass:p.mass,entry:p.entry,exit:p.exit},
			headPoint:xy(p.last),freePoint:xy(p.primary),
			heads,beams:[beam,id],beamCount:2,hypothesis:true,alternatives:[],branchContacts:stems.flatMap(t=>t.branchContacts||[]),
			beamContacts:[{beam,node:p.primary},{beam:id,node:p.joint}],edges:[p.link,...p.shaft]}
		r.stems[r.stems.findIndex(s=>s.id===stem)]=joined
		r.stems=r.stems.filter(s=>!drop(s.id))
		for(const h of save('heads',t=>heads.includes(t.id))){
			h.stems=replace(h.stems)
			h.duration=null
			h.hypothesis=true
		}
		save('headStem',t=>owns(t.stemId))
		r.links.headStem=r.links.headStem.filter(t=>!owns(t.stemId))
		for(const headId of heads)r.links.headStem.push({headId,stemId:stem,contact:name,hypothesis:true})
		for(const t of save('signals',t=>t.stems?.some(drop)||t.near?.some(drop))){
			if(t.stems)t.stems=replace(t.stems)
			if(t.near)t.near=replace(t.near).filter(i=>!t.stems?.includes(i))
		}
		for(const field of ['unexplained','residual']){
			for(const t of save(field,t=>t.touches?.stems?.some(drop)||t.stemContacts?.some(z=>drop(z.stem))||drop(t.assignedStem))){
				if(t.touches?.stems)t.touches.stems=replace(t.touches.stems)
				for(const z of t.stemContacts||[])if(drop(z.stem))z.stem=stem
				if(drop(t.assignedStem))t.assignedStem=stem
			}
		}
		r.signals.push({kind:'îmbinare-acord',stems:[stem],heads,hypothesis:true,proof:c,before,beam:id,
			note:'Traseu continuu prin masa capului comun. Două contacte de grindă distincte. Durata rămâne deschisă.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
