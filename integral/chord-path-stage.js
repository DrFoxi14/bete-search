'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {chords}=require('./chord-path')
const dir='data/int-results/integral-chord-path'
fs.mkdirSync(dir,{recursive:true})
function join({r,g,raw},c){
	const {keep,drop,heads,line,retire}=c
	const touched=i=>i===keep||i===drop
	const redirect=ids=>[...new Set(ids.map(i=>i===drop?keep:i))]
	const ss=r.stems.filter(s=>touched(s.id))
	const hs=r.heads.filter(h=>heads.includes(h.id))
	const relevant=t=>t.stems?.some(touched)||t.near?.some(touched)||t.heads?.some(i=>heads.includes(i))
	c.previous=structuredClone({stems:ss,heads:hs,signals:r.signals.filter(relevant),
		links:r.links.headStem.filter(t=>touched(t.stemId)),groups:r.beamGroups.filter(a=>a.some(touched)),
		beams:r.beams.filter(t=>t.stems.some(touched)),beamLinks:r.links.beamStem.filter(t=>touched(t.stemId))})
	for(const ring of c.rings){
		const source=hs.find(h=>h.id===ring.head),a=g.faces[ring.original],b=g.faces[ring.added]
		const id=1+Math.max(...r.heads.map(h=>h.id))
		ring.newHead=id
		Object.assign(source,{x:a.x,y:a.y,face:a.id,hypothesis:true})
		for(const key of ['u','v','pos','axis','area'])delete source[key]
		const candidate={id,x:b.x,y:b.y,face:b.id,staff:source.staff,stems:[keep],size:[0,0],
			hollow:true,alternatives:[{fill:'unresolved'}],hypothesis:true}
		hs.push(candidate)
		r.heads.push(candidate)
		heads.push(id)
	}
	const contacts=c.first.map(i=>[g.nodes[i].x,g.nodes[i].y]),to=g.nodes[c.tip],beams=c.beam===undefined?[]:[c.beam]
	const staff=ss.find(s=>s.id===keep).staff
	const merged={id:keep,staff,lineId:line,lineIds:[line],heads,beams,beamCount:beams.length,
		headPoint:contacts.length===1?contacts[0]:null,headContacts:contacts,freePoint:[to.x,to.y],...raw.get(line).seg,
		hypothesis:true,alternatives:ss.flatMap(s=>s.alternatives||[])}
	r.stems=r.stems.filter(s=>s.id!==drop).map(s=>s.id===keep?merged:s)
	for(const h of hs){
		h.stems=[keep]
		h.duration=null
	}
	r.links.headStem=r.links.headStem.filter(t=>!touched(t.stemId))
	for(const headId of heads)r.links.headStem.push({stemId:keep,headId,hypothesis:true,contact:'chord-path'})
	if(retire!==undefined){
		r.beams=r.beams.filter(b=>b.id!==retire)
		r.links.beamStem=r.links.beamStem.filter(t=>t.beamId!==retire)
		r.beamGroups=r.beamGroups.filter(a=>!a.some(touched))
	}
	for(const t of r.signals){
		if(t.stems?.includes(drop))t.stems=redirect(t.stems)
		if(t.near?.includes(drop))t.near=redirect(t.near)
	}
	for(const u of r.unexplained){
		for(const t of u.stemContacts||[])if(t.stem===drop)t.stem=keep
		const a=u.touches
		if(a?.stems?.includes(drop))a.stems=redirect(a.stems)
		if(retire!==undefined&&a?.beams)a.beams=a.beams.filter(i=>i!==retire)
	}
	const staves=[...new Set(hs.map(h=>h.staff))]
	r.signals.push({kind:'acord-pe-traseu',stems:[keep],heads,staves,hypothesis:true})
	if(staves.length>1)r.signals.push({kind:'portativ-ambiguu',stems:[keep],heads,staves})
}
for(const page of pages){
	const base='data/int-results/integral-carrier/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const changes=chords(ctx,im)
	for(const c of changes)join(ctx,c)
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
	fs.writeFileSync(dir+'/'+page+'.changes.json',JSON.stringify(changes))
}
