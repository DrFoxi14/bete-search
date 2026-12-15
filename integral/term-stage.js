'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {repairs}=require('./term-graph')
const dir='data/int-results/integral-term'
fs.mkdirSync(dir,{recursive:true})
const nextId=items=>1+Math.max(-1,...items.map(t=>t.id))
for(const page of pages){
	const base='data/int-results/integral-anchors/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8'))
	const {relations:r,res}=input,changes=[]
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const raw=new Map(res.lines.map(l=>[l.id,l]))
	for(const change of repairs(input,im)){
		const {id,xy,from,to,beam,kind,hook,anchor}=change
		const s=r.stems.find(t=>t.id===id),b=r.beams.find(t=>t.id===beam)
		const previous={stem:s,heads:r.heads.filter(h=>s.heads.includes(h.id)),links:r.links.headStem.filter(a=>a.stemId===id)}
		if(kind==='join'){
			r.heads=r.heads.filter(h=>h.id!==change.retired)
			r.links.headStem=r.links.headStem.filter(a=>a.headId!==change.retired)
		}
		const head=change.head??nextId(r.heads)
		const h={id:head,x:xy[0],y:xy[1],size:[0,0],staff:s.staff,stems:[id],alternatives:[{fill:'unresolved'}],hypothesis:true}
		const link={stemId:id,headId:head,hypothesis:true,contact:'graph'}
		if(change.head===undefined){
			r.heads.push(h)
			r.links.headStem.push(link)
		}else{
			r.heads[r.heads.findIndex(t=>t.id===head)]=h
			r.links.headStem[r.links.headStem.findIndex(t=>t.stemId===id&&t.headId===head)]=link
		}
		changes.push({...change,head,line:s.lineId,source:kind,previous})
		r.stems[r.stems.indexOf(s)]={id,lineId:s.lineId,lineIds:[s.lineId],staff:s.staff,heads:[head],
			x1:from[0],y1:from[1],x2:to[0],y2:to[1],beams:kind==='join'?[]:[beam],beamCount:kind==='join'?0:1,alternatives:[],hypothesis:true}
		const split=kind!=='fork',stems=split?[...b.stems]:[anchor]
		const beamId=nextId(r.beams),line=split?b.lineIds[1]:hook
		const bar=(id,i,members)=>({id,lineId:i,lineIds:[i],stems:members,hypothesis:true,...raw.get(i).seg})
		if(split){
			r.beams[r.beams.indexOf(b)]=bar(beam,b.lineIds[0],b.stems)
			changes.push({parent:beam,children:[beam,beamId],added:change.extend===undefined?undefined:{id,line:change.extend}})
			if(kind==='join'){
				if(change.extend===line)stems.push(id)
				else{
					b.stems.push(id)
					r.stems.find(t=>t.id===id).beams.push(beam)
					r.stems.find(t=>t.id===id).beamCount=1
					r.links.beamStem.push({stemId:id,beamId:beam,hypothesis:true})
				}
				const group=r.beamGroups.find(t=>t.includes(b.stems[0]))
				group.push(id)
				const pos=i=>{
					const h=r.heads.find(v=>v.id===r.stems.find(t=>t.id===i).heads[0])
					return h.x*r.frame.d[0]+h.y*r.frame.d[1]
				}
				group.sort((a,b)=>pos(a)-pos(b))
			}
		}else changes.push({line,beamId,stems})
		r.beams.push(bar(beamId,line,stems))
		for(const stemId of stems){
			const carrier=r.stems.find(t=>t.id===stemId)
			carrier.beams.push(beamId)
			carrier.beamCount=carrier.beams.length
			r.links.beamStem.push({stemId,beamId,hypothesis:true})
		}
	}
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
	fs.writeFileSync(dir+'/'+page+'.changes.json',JSON.stringify(changes))
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
}
