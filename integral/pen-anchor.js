'use strict'
const {supported}=require('./anchor-cycle')
const point=n=>[n.x,n.y]
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1]
function anchors({relations:r,res},motifs,im){
	const g=res.graph,byId=new Map(g.edges.map(e=>[e.id,e]))
	const out=[]
	for(const s of r.stems){
		if(s.heads.length||r.links.headStem.some(l=>l.stemId===s.id))continue
		const routes=motifs.notes.filter(n=>n.type==='mass'&&s.lineIds.includes(n.line))
		if(new Set(routes.map(n=>n.head)).size!==1)continue
		const full=routes.filter(n=>{
			const a=point(g.nodes[n.start]),b=point(g.nodes[n.tip])
			const p=[s.x1,s.y1],q=[s.x2,s.y2]
			return same(a,p)&&same(b,q)||same(a,q)&&same(b,p)
		})
		if(full.length!==1)continue
		const [n]=full,a=g.nodes[n.start],b=g.nodes[n.tip]
		if(a.masses.length!==1||a.masses[0]!==n.head||b.masses.length)continue
		if(routes.some(q=>q.start!==n.start||q.edges.some((id,j)=>id!==n.edges[j])))continue
		const mass=g.masses.find(m=>m.id===n.head)
		if(!mass||r.heads.some(h=>h.mass===mass.id||h.x===mass.x&&h.y===mass.y))continue
		const items=r.unexplained.filter(u=>u.kind==='masă'&&u.id===mass.id)
		if(items.length!==1)continue
		const t=items[0].touches
		if(t.stems.length!==1||t.stems[0]!==s.id||t.heads.length||t.beams.length||t.barlines.length)continue
		const path=n.edges.map(i=>byId.get(i))
		let v=n.start
		const seen=new Set([v])
		for(const e of path){
			if(e.a!==v&&e.b!==v)break
			v=e.a+e.b-v
			if(seen.has(v))break
			seen.add(v)
		}
		if(v!==n.tip||seen.size!==path.length+1||!supported(path,g.nodes,im))continue
		out.push({stem:s.id,mass:n.head,line:n.line,start:n.start,tip:n.tip,edges:n.edges,x:mass.x,y:mass.y})
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.mass===q.mass||p.line===q.line)))
}
function apply(r,p){
	const s=r.stems.find(s=>s.id===p.stem),id=1+Math.max(-1,...r.heads.map(h=>h.id))
	const prior=structuredClone(s)
	s.heads=[id]
	s.hypothesis=true
	r.heads.push({id,mass:p.mass,x:p.x,y:p.y,staff:s.staff,stems:[s.id],size:[0,0],
		hypothesis:true,duration:null,alternatives:[{fill:'unresolved'}]})
	r.links.headStem.push({headId:id,stemId:s.id,contact:'branch',hypothesis:true})
	r.signals.push({kind:'ancoră-ambiguă',source:'pen-anchor',proof:p,prior,heads:[id],stems:[s.id],
		hypothesis:true,note:'Masa atinge un singur capăt al traseului. Sensul, umplerea și durata rămân deschise.'})
}
module.exports={anchors,apply}
