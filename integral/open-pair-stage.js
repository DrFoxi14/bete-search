'use strict'
const {index}=require('./cross-index')
const {pairs}=require('./open-pair')
function advance(input,im){
	const ctx=index(input),{r,g}=ctx
	const changes=pairs(ctx,im)
	for(const c of changes){
		const conflicts=r.ownershipConflicts||[]
		let stem=1+Math.max(0,...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
		let head=1+Math.max(0,...r.heads.map(h=>h.id),...conflicts.map(t=>t.head))
		const beamId=1+Math.max(0,...r.beams.map(b=>b.id))
		const members=[],added=[]
		function add(line,start,end,mass,contact){
			const {x:x1,y:y1}=g.nodes[start],{x:x2,y:y2}=g.nodes[end]
			const {x,y}=g.masses.find(m=>m.id===mass)
			r.heads.push({id:head,x,y,staff:c.staff,stems:[stem],size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]})
			r.stems.push({id:stem,lineId:line,lineIds:[line],staff:c.staff,x1,y1,x2,y2,headPoint:[x2,y2],freePoint:[x1,y1],
				heads:[head],beams:[beamId],beamCount:1,hypothesis:true,alternatives:[]})
			r.links.headStem.push({stemId:stem,headId:head,contact,hypothesis:true})
			r.links.beamStem.push({stemId:stem,beamId,contact:contact==='detached'?'detached':'joint',hypothesis:true})
			added.push({head,stem,mass,contact})
			members.push(stem++)
			head++
		}
		add(c.line,c.start,c.end,c.mass,'detached')
		add(c.peer,c.joint,c.tip,c.otherMass,'branch')
		const {x:x1,y:y1}=g.nodes[c.leaf],{x:x2,y:y2}=g.nodes[c.joint]
		r.beams.push({id:beamId,lineId:c.beam,lineIds:[c.beam],x1,y1,x2,y2,stems:members,hypothesis:true})
		r.beamGroups.push(members)
		r.signals.push({kind:'cap-detașat',heads:[added[0].head],stems:[added[0].stem],hypothesis:true,
			note:'Traseul tijei se încheie înainte de masa capului.'})
		r.signals.push({kind:'grindă-ambiguă',heads:added.map(t=>t.head),stems:members,beamId,proof:c,added,hypothesis:true,
			note:'Capătul liber al grinzii nu atinge prima tijă. Limitele traseelor rămân cele observate.'})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('open-pair',advance)
