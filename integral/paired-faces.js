'use strict'
const {evidence,chain}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const ids=a=>a.map(t=>t.id).sort((a,b)=>a-b)
function pairedFaces(ctx,im){
	const {r,g,isolated,free,rows}=ctx
	const {byId,valid,ink,strokes,incident}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const point=([x,y])=>({x,y})
	const occupied=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const out=[]
	for(const t of r.signals){
		if(t.kind!=='umplere-ambiguă'||t.faces?.length!==2||t.heads?.length!==1||t.stems?.length!==2)continue
		const h=r.heads.find(q=>q.id===t.heads[0])
		if(!h||h.stems.length!==2||r.links.accidentalHead.some(q=>q.head===h.id))continue
		const ss=isolated.filter(s=>t.stems.includes(s.id)&&h.stems.includes(s.id)&&s.heads.length===1&&s.heads[0]===h.id&&s.staff===h.staff)
		if(ss.length!==2||r.signals.some(q=>q!==t&&(q.heads?.includes(h.id)||q.stems?.some(i=>h.stems.includes(i))||q.near?.some(i=>h.stems.includes(i)))))continue
		const faces=t.faces.map(i=>g.faces[i]).sort((a,b)=>V(a)-V(b))
		if(faces.some(f=>f.boundary.masses.length!==1||!f.runs.length||f.runs.some(([y,x,z])=>im.v.subarray(y*im.width+x,y*im.width+z+1).some(Boolean))))continue
		const mass=faces[0].boundary.masses[0],m=g.masses[mass]
		if(faces[1].boundary.masses[0]!==mass||r.symbols.some(z=>z.masses?.includes(mass)))continue
		const staff=r.staves.find(s=>s.id===h.staff)
		const band=f=>staff.rows.filter(l=>V(f)>l.a+l.b*U(f)).length
		if(band(faces[1])!==band(faces[0])+1||!(V(faces[0])<V(m)&&V(m)<V(faces[1])))continue
		// Contract the common mass. Reject staff continuations and
		// internal edges as rim witnesses, keeping them in the source.
		const inside=i=>m.nodes.includes(i)
		const row=h.staff+'/'+band(faces[0])
		const sides=[...new Set(m.nodes.flatMap(i=>incident[i]))].filter(e=>inside(e.a)!==inside(e.b)&&e.lineIds.some(i=>rows.get(i)===row&&ink(i).includes(e)))
		if(sides.length!==2)continue
		const outer=sides.map(e=>U(g.nodes[ends(e).find(i=>!inside(i))]))
		if(!(Math.min(...outer)<U(m)&&U(m)<Math.max(...outer)))continue
		const rims=faces.map(f=>f.boundary.edges.map(i=>byId.get(i)).filter(e=>!ends(e).every(inside)&&!e.lineIds.some(i=>rows.has(i))))
		const paths=rims.map(chain)
		if(paths.some(p=>!p||!inside(p[0])||!inside(p.at(-1))||p.slice(1,-1).some(i=>g.nodes[i].masses.length)))continue
		if(paths[0].some(i=>paths[1].includes(i)))continue
		const old=rims.map(es=>ss.filter(s=>s.lineIds.some(i=>ink(i).some(e=>es.includes(e)))))
		if(old.some(a=>a.length!==1)||old[0][0]===old[1][0])continue
		const runs=m.runs.map(([y,x,z])=>({a:paths[0][0],b:paths[1][0],points:[[x,y],[z,y]]}))
		if(rims.flat().some(e=>occupied.has(e.id))||!valid([...rims.flat(),...runs])||!valid([...sides,...runs]))continue
		const options=[]
		for(const u of strokes){
			if(u.lineIds.length!==1||!free(u.lineIds[0])||u.class||u.stemContacts?.length!==1)continue
			const [contact]=u.stemContacts,k=old.findIndex(a=>a[0].id===contact.stem)
			if(k<0||contact.at!=='liber')continue
			const es=u.edges.map(i=>byId.get(i)),path=chain(es)
			if(!path||es.some(e=>occupied.has(e.id)||!ink(u.lineIds[0]).includes(e)||rims.flat().includes(e)))continue
			if(!paths[k].includes(path[0]))path.reverse()
			const root=path[0],tip=path.at(-1)
			if(!paths[k].includes(root)||path.slice(1).some(i=>paths.flat().includes(i)||g.nodes[i].masses.length))continue
			if(!path.slice(1,-1).some(i=>incident[i].some(e=>!es.includes(e)&&e.lineIds.some(j=>rows.get(j)?.startsWith(h.staff+'/')&&ink(j).includes(e)))))continue
			if(!valid(es)||!valid([...es,...rims.flat(),...runs]))continue
			options.push({root,tip,line:u.lineIds[0],stroke:u.id,shaft:ids(es),k})
		}
		if(options.length!==1)continue
		const arm=options[0],face=faces[arm.k]
		// Require independent support from an unresolved natural.
		const signs=[]
		for(const q of r.signals){
			const c=q.proof,p=c?.proof
			if(p?.upper==null||p.lower==null||c.staff!==h.staff||c.target!==null||!r.symbols.some(z=>z.id===q.symbol&&z.kind==='becar'))continue
			if(r.links.accidentalHead.some(z=>z.symbol===q.symbol))continue
			const contact=i=>point(q.before.stems.entries.find(([,s])=>s.id===i)[1].headPoint)
			const a=contact(p.upper),b=contact(p.lower)
			const matches=f=>V(a)<V(f)&&V(f)<V(b)
			if(!matches(face)||matches(faces[1-arm.k])||faces.some(f=>U(f)<=U(b)))continue
			const end=Math.max(...faces.map(U))
			if(r.heads.some(z=>z.staff===h.staff&&z!==h&&U(a)<=U(z)&&U(z)<=end))continue
			if(r.barlines.some(z=>z.staves?.includes(h.staff)&&U(a)<=z.U&&z.U<=end))continue
			if(p.edges.some(i=>!valid([byId.get(i)])))continue
			signs.push(q.symbol)
		}
		if(signs.length!==1)continue
		out.push({head:h.id,staff:h.staff,stems:ids(ss),symbol:signs[0],proof:{...arm,mass,sides:ids(sides),faces:faces.map(f=>f.id),rims:rims.map(ids)}})
	}
	return out.filter(c=>!out.some(t=>t!==c&&(t.symbol===c.symbol||t.head===c.head||t.proof.stroke===c.proof.stroke))).sort((a,b)=>a.head-b.head)
}
module.exports={pairedFaces}
