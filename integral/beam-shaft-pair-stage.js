'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {beam}=require('./beam-record')
const {prior,name,detect}=require('./beam-stages').select('beam-shaft-pair')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	for(const c of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const {g}=ctx
		const a=r.stems.find(s=>s.id===c.keep),b=r.stems.find(s=>s.id===c.retire),peer=r.stems.find(s=>s.id===c.peer)
		const members=[a.id,peer.id],mass=g.masses[c.chord],before={}
		const save=(field,test,remove=false)=>{
			const list=r.links[field]||r[field]
			const entries=[...list.entries()].filter(([,t])=>test(t))
			before[field]={entries:structuredClone(entries),remove}
			if(remove)for(const [i] of entries.slice().reverse())list.splice(i,1)
			return entries.map(([,t])=>t)
		}
		save('stems',t=>t===a||t===b||t===peer,true)
		const heads=save('heads',h=>h.id===c.head||h.stems.some(i=>members.includes(i)),true)
		const old=save('beams',t=>c.prior.includes(t.id),true)
		save('beamGroups',q=>q.includes(b.id),true)
		save('beamStem',l=>c.prior.includes(l.beamId),true)
		save('headStem',l=>l.stemId===b.id,true)
		save('signals',t=>t.stems?.includes(b.id)||t.heads?.includes(c.head),true)
		const touched=t=>t.touches?.heads?.includes(c.head)||t.touches?.stems?.includes(b.id)||t.touches?.beams?.some(i=>c.prior.includes(i))
		const records=save('unexplained',touched),residual=save('residual',touched)
		const id=1+Math.max(-1,...r.beams.map(t=>t.id),...c.prior)
		const bars=[{...beam(ctx.raw,id,c.line,members),edges:c.track,massIds:[c.mass]}]
		if(c.hook!=null)bars.push({...beam(ctx.raw,id+1,c.hook,[a.id]),hook:true})
		r.beams.push(...bars)
		r.beamGroups.push(members)
		const [x1,y1]=a.headPoint,[x2,y2]=b.headPoint
		const merged={id:a.id,staff:a.staff,lineId:c.shaft,lineIds:[...new Set([...a.lineIds,...b.lineIds])],
			x1,y1,x2,y2,headPoint:a.headPoint,freePoint:b.headPoint,dir:a.dir,heads:a.heads.slice(),alternatives:[],hypothesis:true}
		for(const s of [merged,peer]){
			s.hypothesis=true
			s.beams=bars.filter(t=>t.stems.includes(s.id)).map(t=>t.id)
			s.beamCount=s.beams.length
			for(const beamId of s.beams)r.links.beamStem.push({beamId,stemId:s.id,hypothesis:true,contact:s===merged&&beamId===id?'mass':'joint'})
		}
		r.stems.push(merged,peer)
		for(const h of heads.filter(t=>t.id!==c.head)){
			h.duration=null
			h.hypothesis=true
			r.heads.push(h)
		}
		if(mass){
			merged.heads.push(c.head)
			r.heads.push({id:c.head,x:mass.x,y:mass.y,staff:a.staff,stems:[a.id],duration:null,hypothesis:true,size:[0,0],alternatives:[{fill:'unresolved'}]})
			r.links.headStem.push({headId:c.head,stemId:a.id,contact:'mass',hypothesis:true})
		}
		for(const t of [...records,...residual]){
			const u=t.touches
			u.heads=u.heads.filter(i=>i!==c.head)
			u.stems=[...new Set(u.stems.map(i=>i===b.id?a.id:i))]
			u.beams=u.beams.filter(i=>!c.prior.includes(i))
			if(t.kind==='masă'&&t.id===c.chord){
				u.heads.push(c.head)
				t.stemContacts=[{stem:a.id,at:'corp'}]
			}else u.beams.push(id)
		}
		const released=[]
		let uid=Math.max(-1,...r.unexplained.map(u=>u.id),...g.edges.map(q=>q.id))
		for(const {edge,touchesStem,touchesMass} of c.released){
			const e=g.edges.find(t=>t.id===edge)
			const xs=e.points.map(p=>p[0]),ys=e.points.map(p=>p[1])
			const u={kind:'trăsătură',id:++uid,lineIds:e.lineIds,edges:[e.id],box:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)],
				staves:[a.staff],measures:[],touches:{heads:[],stems:touchesStem?[a.id]:[],beams:[],barlines:[],rows:[],strokes:[],masses:touchesMass?[c.chord]:[]},
				stemContacts:touchesStem?[{stem:a.id,at:'corp'}]:[],priorBeams:old.filter(t=>t.lineIds.some(i=>i!==c.shaft&&e.lineIds.includes(i))).map(t=>t.id)}
			if(e.id===c.ledger)Object.assign(u,{class:'linie-suplimentară',ledgerHeads:[c.head],hypothesis:true})
			r.unexplained.push(u)
			released.push(uid)
		}
		const items=[{kind:'masă',id:c.mass},{kind:'trăsătură',id:c.stroke}]
		if(mass)items.push({kind:'masă',id:mass.id})
		r.signals.push({kind:'grindă-ambiguă',heads:merged.heads,stems:members,beams:bars.map(t=>t.id),proof:c,before,released,items,hypothesis:true,
			note:'Două fragmente pe aceeași primitivă. Masa terminală continuă spre tija vecină. Duratele rămân deschise.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
