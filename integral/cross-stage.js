'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {proposals}=require('./cross-proposals')
const staffCycle=process.argv.includes('--staff-cycle')
const dir='data/int-results/integral-'+(staffCycle?'staff-cycle':'cross')
function detect(input,im){
	if(!staffCycle)return proposals(input,im)
	const found=require('./staff-cycle').staffCycles(require('./cross-index').index(input),im)
	const support=p=>[p.line,p.extension,...p.beams]
	return found.filter(p=>!found.some(q=>q!==p&&(p.anchor===q.anchor||support(p).some(i=>support(q).includes(i)))))
}
fs.mkdirSync(dir,{recursive:true})
const nextId=items=>1+Math.max(-1,...items.map(t=>t.id))
for(const page of pages){
	const base='data/int-results/integral-'+(staffCycle?'cross':'term')+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8'))
	const {relations:r,res}=input,changes=[]
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const raw=new Map(res.lines.map(l=>[l.id,l]))
	const longGroups=[]
	for(const p of detect(input,im)){
		if(p.merge){
			const [id,retired]=p.merge,main=r.beams.find(b=>b.id===id)
			main.stems=[...p.members]
			r.beams=r.beams.filter(b=>b.id!==retired)
			r.links.beamStem=r.links.beamStem.filter(t=>!p.merge.includes(t.beamId))
			changes.push({merged:p.merge})
			for(const t of p.tips){
				const old=r.stems.find(s=>s.id===t.id),h=r.heads.find(h=>h.id===old.heads[0]),line=old.lineId
				const previous={stem:old,heads:[h]}
				r.heads[r.heads.indexOf(h)]={id:h.id,x:t.xy[0],y:t.xy[1],size:[0,0],staff:old.staff,stems:[old.id],alternatives:[{fill:'unresolved'}],hypothesis:true}
				r.links.headStem=r.links.headStem.filter(a=>a.stemId!==t.id)
				r.links.headStem.push({stemId:t.id,headId:h.id,contact:'graph',hypothesis:true})
				r.stems[r.stems.indexOf(old)]={id:t.id,lineId:line,lineIds:[line],staff:old.staff,heads:[h.id],alternatives:[],hypothesis:true,...(t.seg??{x1:old.x1,y1:old.y1,x2:old.x2,y2:old.y2})}
				changes.push({id:t.id,head:h.id,line,xy:t.xy,source:'merged',previous})
			}
			for(const stemId of p.members){
				r.stems.find(t=>t.id===stemId).beams=[id]
				r.links.beamStem.push({stemId,beamId:id,hypothesis:true})
			}
			for(const [i,source] of p.beams.entries()){
				let line=source
				const edge=p.hooks[i-1]?.edge
				if(edge!==undefined){
					const points=res.graph.edges.find(e=>e.id===edge).points
					line=nextId(res.lines)
					const [x1,y1]=points[0],[x2,y2]=points.at(-1)
					const derived={id:line,source,edge,points,seg:{x1,y1,x2,y2}}
					raw.set(line,derived)
					res.lines.push(derived)
				}
				const beamId=nextId(r.beams),stems=i?[p.hooks[i-1].id]:[...p.members]
				r.beams.push({id:beamId,lineId:line,lineIds:[line],stems,hypothesis:true,...raw.get(line).seg})
				for(const stemId of stems){
					const s=r.stems.find(t=>t.id===stemId)
					s.beams.push(beamId)
					s.beamCount=s.beams.length
					r.links.beamStem.push({stemId,beamId,hypothesis:true})
				}
				changes.push({beamId,line,stems})
			}
			continue
		}
		if(p.repair!==undefined){
			const {repair:id,members,beams,xy}=p
			const old=r.stems.find(s=>s.id===id),h=r.heads.find(h=>h.id===old.heads[0])
			const line=old.lineId,staff=old.staff
			changes.push({id,head:h.id,line,xy,source:'terminal',previous:{stem:old,heads:[h]}})
			r.heads[r.heads.indexOf(h)]={id:h.id,x:xy[0],y:xy[1],staff,size:[0,0],stems:[id],alternatives:[{fill:'unresolved'}],hypothesis:true}
			r.stems[r.stems.indexOf(old)]={id,lineId:line,lineIds:[line],staff,heads:[h.id],beams:[],alternatives:[],hypothesis:true,...raw.get(line).seg}
			r.links.headStem=r.links.headStem.filter(a=>a.stemId!==id)
			r.links.headStem.push({stemId:id,headId:h.id,contact:'graph',hypothesis:true})
			r.beamGroups.push([...members])
			for(const [i,k] of beams.entries()){
				const beamId=nextId(r.beams),stems=i===0?[...members]:[members[0]]
				r.beams.push({id:beamId,lineId:k,lineIds:[k],stems,hypothesis:true,...raw.get(k).seg})
				for(const stemId of stems){
					const s=r.stems.find(t=>t.id===stemId)
					s.beams.push(beamId)
					s.beamCount=s.beams.length
					r.links.beamStem.push({stemId,beamId,hypothesis:true})
				}
				changes.push({beamId,line:k,stems})
			}
			continue
		}
		if(p.stub!==undefined){
			const {stub,shaft,xy,known,fix,members}=p
			const old=r.stems.find(s=>s.id===stub),bad=r.stems.find(s=>s.id===fix)
			const h=r.heads.find(h=>h.id===bad.heads[0]),head=nextId(r.heads)
			const beamId=nextId(r.beams),[line]=p.beams
			const previous={stem:old,heads:[h]}
			r.heads[r.heads.indexOf(h)]={id:h.id,x:known[0],y:known[1],staff:h.staff,size:[0,0],stems:[fix],alternatives:[{fill:'unresolved'}],hypothesis:true}
			r.heads.push({id:head,x:xy[0],y:xy[1],staff:old.staff,size:[0,0],stems:[stub],alternatives:[{fill:'unresolved'}],hypothesis:true})
			r.links.headStem=r.links.headStem.filter(a=>a.stemId!==fix)
			r.links.headStem.push({stemId:stub,headId:head,contact:'graph',hypothesis:true},{stemId:fix,headId:h.id,contact:'graph',hypothesis:true})
			r.stems[r.stems.indexOf(old)]={id:stub,lineId:shaft,lineIds:[shaft,old.lineId],staff:old.staff,heads:[head],alternatives:[],hypothesis:true,...raw.get(shaft).seg}
			for(const stemId of members){
				const s=r.stems.find(t=>t.id===stemId)
				s.beams=[beamId]
				s.beamCount=1
				r.links.beamStem.push({stemId,beamId,hypothesis:true})
			}
			r.beams.push({id:beamId,lineId:line,lineIds:[line],stems:members,hypothesis:true,...raw.get(line).seg})
			r.beamGroups.push([...members])
			changes.push({id:stub,head,line:shaft,xy,source:'shaft',previous,correction:{id:fix,head:h.id,xy:known}})
			changes.push({beamId,line,stems:members})
			continue
		}
		if(p.lines){longGroups.push(p);continue}
		const {anchor,staff,known,xy,line,beams}=p
		const old=r.stems.find(s=>s.id===anchor),h=r.heads.find(t=>t.id===old.heads[0])
		const id=nextId(r.stems),head=nextId(r.heads),members=[anchor,id]
		const previous={stem:old,heads:[h],links:r.links.headStem.filter(a=>a.stemId===anchor)}
		const beamIds=beams.map((_,i)=>nextId(r.beams)+i)
		function note(s,i,k,[x,y]){
			return {stem:{id:s,lineId:k,lineIds:[k],staff,heads:[i],beams:[...beamIds],
				beamCount:beamIds.length,alternatives:[],hypothesis:true,...raw.get(k).seg},
				head:{id:i,x,y,size:[0,0],staff,stems:[s],alternatives:[{fill:'unresolved'}],hypothesis:true},
				link:{stemId:s,headId:i,hypothesis:true,contact:'graph'}}
		}
		const first=note(anchor,h.id,p.replace??old.lineId,known),second=note(id,head,line,xy)
		if(p.single){
			second.stem.beams=[beamIds[0]]
			second.stem.beamCount=1
		}
		r.stems[r.stems.indexOf(old)]=first.stem
		if(p.replace===undefined)r.heads[r.heads.indexOf(h)]=first.head
		r.links.headStem=r.links.headStem.filter(a=>a.stemId!==anchor)
		r.stems.push(second.stem)
		r.heads.push(second.head)
		r.links.headStem.push(first.link,second.link)
		if(p.replace!==undefined){
			const third=r.stems.find(s=>s.id===p.unchanged)
			third.beams=[...beamIds]
			third.beamCount=beamIds.length
			members.push(third.id)
			changes.push({id,head,line,xy,source:'chain',previous})
			changes.push({id:anchor,existingHead:h.id,line:p.replace,to:[first.stem.x2,first.stem.y2]})
		}else changes.push({id,head,line,xy,source:'cycle',previous,correction:{id:anchor,head:h.id,xy:known}})
		for(const [i,k] of beams.entries()){
			const beamId=beamIds[i],stems=p.single&&i?[anchor]:[...members]
			r.beams.push({id:beamId,lineId:k,lineIds:[k],stems,hypothesis:true,...raw.get(k).seg})
			for(const stemId of stems)r.links.beamStem.push({stemId,beamId,hypothesis:true})
			changes.push({beamId,line:k,stems})
		}
		const u=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
		const order=i=>{
			const h=r.heads.find(h=>h.id===r.stems.find(s=>s.id===i).heads[0])
			return u([h.x,h.y])
		}
		r.beamGroups.push([...members].sort((a,b)=>order(a)-order(b)))
	}
	for(const p of longGroups){
		const {anchor,end,continuation,staff,xy,lines,beams}=p
		if(p.link===undefined){
			const shaft=r.stems.find(s=>s.id===end),arm=r.stems.find(s=>s.id===continuation)
			const kept=r.heads.find(h=>h.id===arm.heads[0]),retired=r.heads.find(h=>h.id===shaft.heads[0])
			changes.push({relink:{id:end,head:kept.id},previous:{arm,shaft,retired}})
			r.heads=r.heads.filter(h=>h!==retired)
			r.stems=r.stems.filter(s=>s!==arm)
			r.links.headStem=r.links.headStem.filter(a=>a.stemId!==end&&a.stemId!==continuation)
			r.links.headStem.push({stemId:end,headId:kept.id,contact:'graph',hypothesis:true})
			kept.stems=[end]
			r.stems[r.stems.indexOf(shaft)]={id:end,lineId:shaft.lineId,lineIds:[shaft.lineId],staff,heads:[kept.id],
				beams:[],beamCount:0,alternatives:[],hypothesis:true,...raw.get(shaft.lineId).seg}
		}
		const members=[]
		for(const [i,line] of lines.entries()){
			const id=nextId(r.stems),head=nextId(r.heads),[x,y]=xy[i]
			r.heads.push({id:head,x,y,size:[0,0],staff,stems:[id],alternatives:[{fill:'unresolved'}],hypothesis:true})
			r.stems.push({id,lineId:line,lineIds:[line],staff,heads:[head],beams:[],beamCount:0,alternatives:[],hypothesis:true,...raw.get(line).seg})
			r.links.headStem.push({stemId:id,headId:head,contact:'graph',hypothesis:true})
			changes.push({id,head,line,xy:xy[i],source:p.link===undefined?'chain-group':'linked'})
			members.push(id)
		}
		if(p.link===undefined)members.push(anchor,end)
		r.beamGroups.push(members)
		for(const [i,line] of beams.entries()){
			const beamId=nextId(r.beams),stems=i===0?[...members]:[i===1?members[1]:end]
			const lineIds=p.link!==undefined&&i===0?[line,p.link]:[line]
			r.beams.push({id:beamId,lineId:line,lineIds,stems,hypothesis:true,...raw.get(line).seg})
			for(const stemId of stems){
				const s=r.stems.find(t=>t.id===stemId)
				s.beams.push(beamId)
				s.beamCount=s.beams.length
				r.links.beamStem.push({stemId,beamId,hypothesis:true})
			}
			changes.push({beamId,line,stems})
		}
	}
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
	fs.writeFileSync(dir+'/'+page+'.changes.json',JSON.stringify(changes))
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
}
