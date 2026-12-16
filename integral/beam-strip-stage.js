'use strict'
const {index}=require('./cross-index')
const {strips}=require('./beam-strip')
function advance(input,im,step){
	const ledger=step==='ledger-pair'
	const detect=ledger?require('./ledger-pair').pairs:strips
	const ctx=index(input),{r,g}=ctx
	const changes=detect(ctx,im)
	for(const c of changes){
		const conflicts=r.ownershipConflicts||[]
		const stem=1+Math.max(0,...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
		const head=1+Math.max(0,...r.heads.map(h=>h.id),...conflicts.map(t=>t.head))
		const staff=c.staff,heads=[],stems=[]
		for(const bar of c.bars){
			const beamId=1+Math.max(0,...r.beams.map(b=>b.id))
			const members=bar.members.map(i=>stem+i)
			const raw=ctx.raw.get(bar.line).points
			const [x1,y1]=raw[0],[x2,y2]=raw.at(-1)
			r.beams.push({id:beamId,lineId:bar.line,lineIds:[bar.line],x1,y1,x2,y2,stems:members,hypothesis:true,open:bar.detached!==undefined})
			r.beamGroups.push(members)
			for(const i of bar.members){
				const p=c.parts[i],sid=stem+i,id=head+i
				const {x,y}=p.mass===undefined?g.nodes[p.center]:g.masses.find(m=>m.id===p.mass),{x:x1,y:y1}=g.nodes[p.start],{x:x2,y:y2}=g.nodes[p.tip]
				r.heads.push({id,x,y,lineId:p.head,staff,stems:[sid],size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]})
				r.stems.push({id:sid,lineId:p.line,lineIds:[p.line,p.extension].filter(i=>i!==undefined),staff,x1,y1,x2,y2,headPoint:[x1,y1],freePoint:[x2,y2],
					heads:[id],beams:[beamId],beamCount:1,hypothesis:true,alternatives:[]})
				r.links.headStem.push({headId:id,stemId:sid,contact:'detached',hypothesis:true})
				r.links.beamStem.push({stemId:sid,beamId,contact:i===bar.detached?'detached':'joint',hypothesis:true})
				heads[i]=id
				stems[i]=sid
			}
		}
		for(const [i,sets] of (c.ledgers||[]).entries())for(const edges of sets){
			const es=g.edges.filter(e=>edges.includes(e.id))
			const pts=es.flatMap(e=>e.points),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1])
			const id=1+Math.max(0,...r.unexplained.map(t=>t.id))
			const sources=r.unexplained.filter(t=>t.edges?.some(e=>edges.includes(e))).map(t=>t.id)
			r.unexplained.push({id,edges,kind:'trăsătură',class:'linie-suplimentară',ledgerHeads:[heads[i]],hypothesis:true,
				lineIds:[...new Set(es.flatMap(e=>e.lineIds))],staves:[staff],measures:[],stemContacts:[],
				box:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)],
				touches:{heads:[],stems:[],beams:[],barlines:[],rows:[],strokes:sources,masses:[]}})
		}
		r.signals.push({kind:'grindă-ambiguă',heads,stems,proof:c,hypothesis:true,
			note:ledger?'Traseele dintre tije și ordinea liniilor suplimentare susțin două capete detașate. Duratele rămân deschise.':'Asociere prin ordinea ramurilor între aceleași limite. Capetele sunt separate de tije. Incidențele întrerupte se păstrează explicit.'})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('beam-strip',advance)
