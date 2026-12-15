'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {repairs}=require('./shared-carrier')
const {includeStem}=require('./group-members')
const dir='data/int-results/integral-carrier'
fs.mkdirSync(dir,{recursive:true})
const unique=a=>[...new Set(a)]
function apply(ctx,c){
	const {r,g,raw,edges}=ctx
	const stem=id=>r.stems.find(s=>s.id===id)
	const head=id=>r.heads.find(h=>h.id===id)
	const keep=c.keep.stem,drop=c.drop.stem
	const retired=c.chord?[]:[c.drop.head]
	// A beamed stem already has a filled head. A hollow candidate
	// generated solely from its own return edge is not independent ink.
	for(const i of c.opposite||[]){
		const s=stem(i)
		if(!s.heads.some(j=>head(j).hollow===false))continue
		for(const j of s.heads){
			const h=head(j)
			if(!h.hollow||h.stems.length!==1||h.stems[0]!==i)continue
			for(const e of edges.get(s.lineId)){
				if(e.a!==e.b||!e.points.length||g.nodes[e.a].masses.length)continue
				const center=k=>e.points.reduce((v,p)=>v+p[k],0)/e.points.length
				if(center(0)===h.x&&center(1)===h.y){
					retired.push(j)
					c.returnEdge=e.id
				}
			}
		}
	}
	c.retired=retired
	const touched=unique([keep,drop,...(c.members||[])])
	const involved=t=>t.stems?.some(i=>touched.includes(i))||t.near?.includes(drop)||t.heads?.some(i=>retired.includes(i))
	c.previous=structuredClone({stems:touched.map(stem),heads:r.heads.filter(h=>h.stems.some(i=>touched.includes(i))),
		beams:r.beams.filter(b=>b.stems.some(i=>touched.includes(i))),groups:r.beamGroups.filter(a=>a.some(i=>touched.includes(i))),
		signals:r.signals.filter(involved),links:r.links.headStem.filter(t=>touched.includes(t.stemId))})
	const old=stem(keep),tip=c.chord?g.nodes[c.tip]:null
	const united={id:keep,lineId:c.line,lineIds:[c.line],staff:old.staff,heads:[c.keep.head],beams:[],beamCount:0,
		hypothesis:true,alternatives:[],headPoint:old.headPoint,freePoint:c.chord?[tip.x,tip.y]:stem(drop).headPoint,...raw.get(c.line).seg}
	if(c.chord){
		united.heads.push(c.drop.head)
		head(c.drop.head).stems=[keep]
	}
	r.stems=r.stems.filter(s=>s.id!==drop).map(s=>s.id===keep?united:s)
	r.heads=r.heads.filter(h=>!retired.includes(h.id))
	r.links.headStem=r.links.headStem.filter(t=>!retired.includes(t.headId)).map(t=>t.stemId===drop?{headId:t.headId,stemId:keep,hypothesis:true}:t)
	r.beamGroups=r.beamGroups.filter(a=>!a.includes(drop))
	r.beams=r.beams.filter(t=>t.id!==c.beam)
	r.links.beamStem=r.links.beamStem.filter(t=>t.beamId!==c.beam)
	if(!c.chord){
		const target=c.existing===undefined?{id:1+Math.max(c.beam,...r.beams.map(t=>t.id)),lineId:c.lineBeam,lineIds:[c.lineBeam],
			stems:[],hypothesis:true,...raw.get(c.lineBeam).seg}:r.beams.find(b=>b.id===c.existing)
		if(c.existing===undefined)r.beams.push(target)
		c.target=target.id
		for(const id of c.members){
			const s=stem(id)
			s.heads=s.heads.filter(i=>!retired.includes(i))
			if(target.stems.includes(id))continue
			target.stems.push(id)
			s.beams.push(target.id)
			s.beamCount=s.beams.length
			r.links.beamStem.push({stemId:id,beamId:target.id,hypothesis:true})
		}
		for(const id of c.members)includeStem(r,target,id)
	}
	for(const h of r.heads)if(h.stems.some(i=>touched.includes(i)))h.duration=null
	r.signals=r.signals.filter(t=>{
		if(t.heads?.some(i=>retired.includes(i)))return false
		if(!t.stems?.includes(drop)&&!t.near?.includes(drop))return true
		if(['punte-deschisă','grindă-ambiguă'].includes(t.kind)&&t.stems.includes(drop)&&t.stems.includes(keep)&&t.stems.length===2)return false
		if(t.kind==='punte-deschisă'&&c.members){
			const ids=unique([...t.stems,...t.near].map(i=>i===drop?keep:i))
			if(ids.length===c.members.length&&ids.every(i=>c.members.includes(i)))return false
		}
		for(const k of ['stems','near'])if(t[k])t[k]=unique(t[k].map(i=>i===drop?keep:i))
		return true
	})
	r.signals.push({kind:'suport-reunit',stems:[keep],line:c.line,priorBeam:c.beam,
		interpretation:c.chord?'acord':'contact-grindă',hypothesis:true})
	for(const u of r.unexplained){
		for(const t of u.stemContacts||[])if(t.stem===drop)t.stem=keep
		const a=u.touches
		if(!a)continue
		if(a.heads)a.heads=a.heads.filter(i=>!retired.includes(i))
		if(a.stems)a.stems=unique(a.stems.map(i=>i===drop?keep:i))
		if(a.beams)a.beams=a.beams.filter(i=>i!==c.beam)
	}
}
for(const page of pages){
	const base='data/int-results/integral-partition/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const changes=repairs(ctx,im)
	for(const c of changes)apply(ctx,c)
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
	fs.writeFileSync(dir+'/'+page+'.changes.json',JSON.stringify(changes))
}
