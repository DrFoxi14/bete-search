'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {beamSets}=require('./beam-sets')
const anchored=process.argv.includes('--anchors')
const detect=anchored?require('./anchors').anchors:beamSets
const dir=anchored?'data/int-results/integral-anchors':'data/int-results/integral-groups'
fs.mkdirSync(dir,{recursive:true})
const firstId=items=>1+Math.max(-1,...items.map(t=>t.id))
for(const p of pages){
	const base='data/int-results/integral-'+(anchored?'groups':'junctions')+'/'+p
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8'))
	const {relations:r,res}=input
	const im=decodeGray('data/muscima-pp/images/'+p+'.png')
	const changes=[]
	const raw=new Map(res.lines.map(l=>[l.id,l]))
	for(const group of detect(input,im)){
		const {notes,beams,staff}=group
		const beamStart=firstId(r.beams),stemStart=firstId(r.stems),headStart=firstId(r.heads)
		const ids=notes.map((_,i)=>stemStart+i)
		const existing=r.beams.filter(b=>anchored?beams.includes(b.lineId):b.id===group.existing)
		const anchor=r.stems.find(s=>s.id===group.anchor)
		const beamIds=new Map(beams.map((line,i)=>[line,existing.find(b=>b.lineId===line)?.id??beamStart+i]))
		for(const [i,n] of notes.entries()){
			const id=ids[i],head=headStart+i,[x,y]=n.xy
			const attached=n.attached.map(l=>beamIds.get(l))
			r.heads.push({id:head,x,y,size:[0,0],staff,stems:[id],alternatives:[{fill:'unresolved'}],hypothesis:true})
			r.stems.push({id,lineId:n.line,lineIds:[n.line],staff,heads:[head],beams:attached,
				beamCount:attached.length,alternatives:[],hypothesis:true,...raw.get(n.line).seg})
			r.links.headStem.push({stemId:id,headId:head,hypothesis:true,contact:'graph'})
			changes.push({...n,id,head,source:group.kind})
		}
		for(const [line,beamId] of beamIds){
			const stems=ids.filter((id,i)=>notes[i].attached.includes(line))
			const prior=existing.find(b=>b.id===beamId)
			if(prior){
				prior.stems.push(...stems)
				for(const stemId of stems)r.links.beamStem.push({stemId,beamId,hypothesis:true})
				continue
			}
			if(anchor){
				stems.push(anchor.id)
				anchor.beams.push(beamId)
				anchor.beamCount=anchor.beams.length
			}
			r.beams.push({id:beamId,lineId:line,lineIds:[line],stems,hypothesis:true,...raw.get(line).seg})
			for(const stemId of stems)r.links.beamStem.push({stemId,beamId,hypothesis:true})
			changes.push({beamId,line,stems})
		}
		if(existing.length||anchor){
			const members=anchor?[anchor.id]:r.beamGroups.find(t=>t.includes(existing[0].stems[0]))
			if(anchor)r.beamGroups.push(members)
			members.push(...ids)
			const order=id=>{
				const h=r.heads.find(h=>h.id===r.stems.find(s=>s.id===id).heads[0])
				return h.x*r.frame.d[0]+h.y*r.frame.d[1]
			}
			members.sort((a,b)=>order(a)-order(b))
			if(anchored)for(const id of members){
				const s=r.stems.find(t=>t.id===id)
				const count=new Set(s.beams).size
				if(s.beamCount!==count){
					changes.push({stemId:id,previousCount:s.beamCount,count})
					s.beamCount=count
				}
			}
		}else r.beamGroups.push(ids)
	}
	fs.writeFileSync(dir+'/'+p+'.json',JSON.stringify(input))
	fs.writeFileSync(dir+'/'+p+'.changes.json',JSON.stringify(changes))
	fs.copyFileSync(base+'.meta.json',dir+'/'+p+'.meta.json')
}
