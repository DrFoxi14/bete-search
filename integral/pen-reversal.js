'use strict'
const {supported}=require('./anchor-cycle')
const {enclosed}=require('./fill-ink')
const only=a=>a.length===1?a[0]:undefined
const end=(n,p)=>p&&n.x===p[0]&&n.y===p[1]
const reversal=new Set(['cap-prin-gol-sens','cap-lipit-sens'])

// Two independent arcs at a mass must enclose actual paper. A graph
// face may also touch the outside of both arcs, so test containment.
function paper(a,b,faces,im){
	const polygon=a.points.concat(a.b===b.a?b.points:[...b.points].reverse())
	for(const f of faces){
		if(![a,b].every(e=>f.boundary.edges.includes(e.id))||!enclosed(f,im))continue
		for(const [y,l,h] of f.runs)for(let x=l;x<=h;x++){
			let odd=false,prev=polygon.at(-1)
			for(const [u,v] of polygon){
				if((v>y)!==(prev[1]>y)&&x<u+(y-v)*(prev[0]-u)/(prev[1]-v))odd=!odd
				prev=[u,v]
			}
			if(odd)return f.id
		}
	}
}
function loops(g,m,n,im){
	const arcs=g.edges.filter(e=>e.a!==e.b&&!n.edges.includes(e.id)&&(m.nodes.includes(e.a)||m.nodes.includes(e.b)))
	const out=[]
	for(const a of arcs)for(const b of arcs){
		if(a.id>=b.id||![a.a,a.b].includes(b.a)||![a.a,a.b].includes(b.b))continue
		if(!supported([a,b],g.nodes,im))continue
		const face=paper(a,b,g.faces,im)
		if(face!==undefined)out.push({arcs:[a.id,b.id],face})
	}
	return out
}
function candidates({relations:r,res},motifs,im){
	const g=res.graph,out=[]
	for(const flip of r.signals.filter(t=>reversal.has(t.kind))){
		const s=r.stems.find(t=>t.id===only(flip.stems))
		if(!s?.freePoint||!s.headPoint||s.beams.length||s.beamCount||s.heads.length!==1)continue
		const h=r.heads.find(t=>t.id===s.heads[0])
		if(!h||only(h.stems)!==s.id||only(flip.heads)!==h.id)continue
		const related=r.signals.filter(t=>t.heads?.includes(h.id)||t.stems?.includes(s.id))
		if(related.some(t=>only(t.stems||[])!==s.id||only(t.heads||[])!==h.id||
			(t!==flip&&!['steag-ambiguu','portativ-ambiguu'].includes(t.kind))))continue
		const staves=[...new Set([h.staff,s.staff,...related.flatMap(t=>t.staves||[])])]
		if(staves.length<2)continue
		if(r.links.accidentalHead.some(t=>t.headId===h.id)||r.symbols.some(t=>t.heads?.includes(h.id)))continue
		const link=only(r.links.headStem.filter(t=>t.stemId===s.id||t.headId===h.id))
		if(link?.headId!==h.id||link.stemId!==s.id)continue
		const n=only(motifs.notes.filter(n=>n.type==='mass'&&flip.masses?.includes(n.head)&&s.lineIds.includes(n.line)&&
			end(g.nodes[n.start],s.freePoint)&&end(g.nodes[n.tip],s.headPoint)))
		if(!n||only(g.nodes[n.start].masses)!==n.head||g.nodes[n.tip].masses.length)continue
		const m=g.masses[n.head],u=only(r.unexplained.filter(t=>t.kind==='masă'&&t.id===n.head))
		if(!u||only(u.touches.stems)!==s.id||!u.touches.rows.some(([id])=>id===s.staff))continue
		if(r.heads.some(q=>q.mass===m.id||q.x===m.x&&q.y===m.y))continue
		if(!supported(n.edges.map(i=>g.edges[i]),g.nodes,im))continue
		const loop=only(loops(g,m,n,im))
		if(!loop)continue
		out.push({stem:s.id,head:h.id,staves,mass:n.head,x:m.x,y:m.y,edges:n.edges,loop})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.mass===q.mass||p.stem===q.stem||p.loop.face===q.loop.face)))
}
function apply(r,p){
	const s=r.stems.find(t=>t.id===p.stem),h=r.heads.find(t=>t.id===p.head)
	const link=r.links.headStem.find(t=>t.headId===h.id)
	const signals=r.signals.filter(t=>t.heads?.includes(h.id)||t.stems?.includes(s.id))
	const prior=structuredClone({stem:s,head:h,link,signals})
	r.signals=r.signals.filter(t=>!signals.includes(t))
	r.heads[r.heads.indexOf(h)]={id:h.id,x:p.x,y:p.y,mass:p.mass,staff:s.staff,stems:[s.id],
		size:[0,0],hypothesis:true,duration:null,alternatives:[{fill:'unresolved'}]}
	r.links.headStem[r.links.headStem.indexOf(link)]={headId:h.id,stemId:s.id,hypothesis:true,contact:'branch'}
	;[s.headPoint,s.freePoint]=[s.freePoint,s.headPoint]
	delete s.dir
	s.hypothesis=true
	s.alternatives=s.alternatives.filter(t=>t.source!=='steag')
	r.signals.push({kind:'ancoră-ambiguă',source:'pen-reversal',stems:[s.id],heads:[h.id],staves:p.staves,
		proof:p,prior,hypothesis:true,note:'Capăt cu masă și contur închis. Sensul anterior și semnele dependente rămân alternative separate.'})
}
module.exports={candidates,apply,loops}
