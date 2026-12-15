'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {chords,ledgerArms,boundaries}=require('./through-row')
const dir='data/int-results/integral-through-row'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-row-bridge/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const changes=chords(ctx,im)
	let nextBeam=1+Math.max(0,...r.beams.map(b=>b.id))
	for(const c of changes){
		const conflicts=r.ownershipConflicts||[]
		const stem=1+Math.max(...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
		let nextHead=1+Math.max(...r.heads.map(h=>h.id),...conflicts.map(t=>t.head))
		const retired=r.beams.find(b=>b.id===c.beam)
		const prior={beam:retired,group:r.beamGroups.find(t=>t.includes(c.anchor)),
			links:r.links.beamStem.filter(a=>a.beamId===c.beam),headLink:r.links.headStem.find(a=>a.headId===c.head),
			stems:[],heads:[],touches:[],ink:[]}
		r.beams=r.beams.filter(b=>b!==retired)
		r.beamGroups=r.beamGroups.filter(t=>t!==prior.group)
		r.links.beamStem=r.links.beamStem.filter(a=>a.beamId!==c.beam)
		const row=r.staves.find(s=>s.id===c.staff).rows[c.row]
		row.lineIds.push(c.line)
		for(const s of r.stems.filter(s=>retired.stems.includes(s.id))){
			prior.stems.push(structuredClone(s))
			s.beams=[]
			s.beamCount=0
			for(const h of r.heads.filter(h=>s.heads.includes(h.id))){
				prior.heads.push(structuredClone(h))
				h.duration=null
			}
		}
		const anchor=r.stems.find(s=>s.id===c.anchor)
		r.stems[r.stems.indexOf(anchor)]={id:c.anchor,lineId:anchor.lineId,lineIds:anchor.lineIds,staff:c.staff,
			x1:anchor.x1,y1:anchor.y1,x2:anchor.x2,y2:anchor.y2,freePoint:anchor.headPoint,headPoint:anchor.freePoint,
			heads:[],beams:[],beamCount:0,alternatives:[],hypothesis:true}
		const {x:x1,y:y1}=g.nodes[c.partner.vertices[0]],{x:x2,y:y2}=g.nodes[c.second.center]
		r.stems.push({id:stem,staff:c.staff,lineId:c.partner.line,lineIds:[c.partner.line],heads:[],x1,y1,x2,y2,
			headPoint:[x2,y2],freePoint:[x1,y1],beams:[],beamCount:0,alternatives:[],hypothesis:true})
		r.links.headStem=r.links.headStem.filter(a=>a.headId!==c.head)
		const added=[]
		function attach(owner,line,contact,id=nextHead++){
			const pts=ctx.raw.get(line).points,[x,y]=pts[Math.floor(pts.length/2)]
			const h={id,x,y,lineId:line,staff:c.staff,stems:[owner],size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]}
			if(id===c.head)r.heads[r.heads.findIndex(t=>t.id===id)]=h
			else r.heads.push(h)
			r.stems.find(t=>t.id===owner).heads.push(id)
			r.links.headStem.push({headId:id,stemId:owner,contact,hypothesis:true})
			added.push({head:id,stem:owner,line})
		}
		attach(c.anchor,c.first.line,'fork',c.head)
		attach(stem,c.second.line,'fork')
		for(const branch of c.heads)attach(branch.owner??stem,branch.line,'branch')
		const members=[c.anchor,stem]
		for(const line of [c.beamLine,c.hook]){
			const id=nextBeam++,stems=line===c.beamLine?members:[c.anchor]
			const pts=ctx.raw.get(line).points,[x1,y1]=pts[0],[x2,y2]=pts.at(-1)
			r.beams.push({id,lineId:line,lineIds:[line],stems,x1,y1,x2,y2,hypothesis:true})
			for(const stemId of stems){
				const s=r.stems.find(t=>t.id===stemId)
				s.beams.push(id)
				s.beamCount=s.beams.length
				r.links.beamStem.push({beamId:id,stemId,hypothesis:true})
			}
		}
		r.beamGroups.push(members)
		const claimed=new Set([...c.partner.route,...[c.beamLine,c.hook,...added.map(t=>t.line)].flatMap(i=>ctx.edges.get(i).map(e=>e.id))])
		const ledgers=[]
		for(const fan of [c.first,c.second]){
			const arms=ledgerArms(ctx,c,fan,im)
			if(!arms)continue
			const t=added.find(a=>a.line===fan.line)
			const es=g.edges.filter(e=>arms.includes(e.id))
			const points=es.flatMap(e=>e.points)
			const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
			const id=1+Math.max(0,...r.unexplained.map(u=>u.id),...ledgers.map(u=>u.id))
			ledgers.push({id,kind:'trăsătură',class:'linie-suplimentară',edges:arms,ledgerHeads:[t.head],hypothesis:true,
				lineIds:[...new Set(es.flatMap(e=>e.lineIds))],staves:[c.staff],measures:[],stemContacts:[],
				box:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)],
				touches:{heads:[t.head],stems:[t.stem],beams:[],barlines:[],rows:[],strokes:[],masses:[]}})
		}
		r.unexplained=r.unexplained.filter((u,index)=>{
			if(!u.edges?.length||!u.edges.every(i=>claimed.has(i)))return true
			prior.ink.push({index,u})
			return false
		})
		const archived=new Set(prior.ink.filter(t=>t.u.kind==='trăsătură').map(t=>t.u.id))
		for(const key of ['disagree','residual','unexplained'])for(const [i,t] of r[key].entries()){
			if(!t.touches?.beams?.includes(c.beam)&&!t.touches?.heads?.includes(c.head)&&
				!t.touches?.strokes?.some(id=>archived.has(id)))continue
			prior.touches.push({key,i,value:structuredClone(t.touches)})
			if(t.touches.strokes)t.touches.strokes=t.touches.strokes.filter(id=>!archived.has(id))
			t.touches.beams=t.touches.beams.filter(i=>i!==c.beam)
			if(t.touches.heads.includes(c.head)){
				t.touches.heads=t.touches.heads.filter(i=>i!==c.head)
				t.touches.masses=[...new Set([...t.touches.masses,c.mass])]
			}
		}
		r.unexplained.push(...ledgers)
		r.signals.push({kind:'grindă-ambiguă',heads:added.map(t=>t.head),stems:[...retired.stems,stem],proof:c,prior,added,
			hypothesis:true,note:'Traseu prin interiorul tijelor atribuit portativului. Apartenența ramurilor la acorduri și grinda parțială rămân ipoteze.'})
	}
	for(const b of boundaries(index(input),im)){
		const {x:x1,y:y1}=g.nodes[b.marks[0]],{x:x2,y:y2}=g.nodes[b.marks.at(-1)]
		const U=((x1+x2)*r.frame.d[0]+(y1+y2)*r.frame.d[1])/2
		const u=Object.fromEntries(r.staves.filter(s=>b.staves.includes(s.id)).map(s=>[s.id,(U-s.U0)/s.S]))
		const id=1+Math.max(0,...r.barlines.map(t=>t.id))
		r.barlines.push({id,lineId:b.line,lineIds:[b.line],staves:b.staves,x1,y1,x2,y2,U,u,multi:true,hypothesis:true,proof:b})
		const systems=r.systems.filter(s=>s.staves.some(i=>b.staves.includes(i)))
		if(systems.length>1)r.staffSignals.push({kind:'sisteme-ambigue',staves:b.staves,barline:id,
			systems:systems.map(s=>s.id),note:'Bara propusă traversează două sisteme detectate separat. Delimitarea măsurilor rămâne deschisă.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
