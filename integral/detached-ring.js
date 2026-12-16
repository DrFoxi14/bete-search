'use strict'
const {evidence,chain}=require('./beam-lanes')
const {cycle}=require('./accidental-cycle')
const ends=e=>[e.a,e.b]
const ids=a=>[...new Set(a.map(e=>e.id))].sort((a,b)=>a-b)
function detachedRings(ctx,im,partner,forkEnd=null){
	const {g,r,rows,free}=ctx
	const {byId,incident,valid,ink,strokes}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const occupied=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const candidates=strokes.filter(u=>(forkEnd||u.class==='candidat-tijă')&&u.staves.length===1&&!u.assignedStem&&!u.stemContacts?.length&&!u.touches.heads.length&&!u.touches.beams.length&&!u.touches.barlines.length&&!u.touches.masses.length)
	const options=[]
	for(const u of candidates){
		const [staff]=u.staves,st=r.staves.find(t=>t.id===staff)
		const shaft=u.edges.map(i=>byId.get(i)),path=chain(shaft)
		if(!path||path.some(i=>g.nodes[i].masses.length)||shaft.some(e=>occupied.has(e.id))||!valid(shaft))continue
		const lines=u.lineIds.filter(i=>free(i)&&shaft.some(e=>ink(i).includes(e)))
		if(lines.length!==1||shaft.some(e=>!e.lineIds.includes(lines[0])))continue
		const labels=e=>e.lineIds.filter(i=>rows.get(i)?.startsWith(staff+'/')&&ink(i).includes(e)).map(i=>rows.get(i))
		const cross=[],support=[]
		let conflict=false,junction=null
		for(const v of path){
			const sides=incident[v].filter(e=>!shaft.includes(e))
			if(!sides.length&&(v===path[0]||v===path.at(-1)))continue
			if(forkEnd&&(v===path[0]||v===path.at(-1))){
				const branches=forkEnd({sides,v,g,incident,valid,line:lines[0]})
				if(branches){
					if(junction!=null){conflict=true;break}
					junction=v
					support.push(...branches)
					continue
				}
			}
			if(sides.length!==2){conflict=true;break}
			const common=[...new Set(sides.flatMap(labels))].filter(l=>sides.every(e=>e.lineIds.some(i=>rows.get(i)===l)))
			if(common.length!==1||cross.includes(common[0])){conflict=true;break}
			cross.push(common[0])
			support.push(...sides)
		}
		if(forkEnd&&junction==null)continue
		if(conflict||cross.length<(partner?1:2)||support.some(e=>occupied.has(e.id))||!valid([...support,...shaft]))continue
		const hs=r.heads.filter(h=>h.staff===staff),bars=r.barlines.filter(t=>t.staves.includes(staff))
		const band=p=>st.rows.filter(l=>V(p)>l.a+l.b*U(p)).length
		const blocks=(a,b)=>hs.some(h=>a<=U(h)&&U(h)<=b)||bars.some(t=>a<=t.U&&t.U<=b)
		const zone=path.map(i=>U(g.nodes[i]))
		if(blocks(Math.min(...zone),Math.max(...zone)))continue
		for(const f of g.faces){
			if(f.boundary.masses.length||!f.runs.length)continue
			const left=Math.min(...zone,U(f)),right=Math.max(...zone,U(f))
			if(!partner&&blocks(left,right))continue
			if(partner&&bars.some(t=>left<=t.U&&t.U<=right))continue
			const tips=[path[0],path.at(-1)]
			const roots=tips.filter(i=>(forkEnd?i===junction:incident[i].length===1)&&(V(f)-V(g.nodes[i]))*(V(g.nodes[tips.find(j=>j!==i)])-V(g.nodes[i]))<0)
			if(roots.length!==1)continue
			const [root]=roots,tip=tips.find(j=>j!==root)
			const es=f.boundary.edges.map(i=>byId.get(i))
			const rim=es.length===1&&es[0].a===es[0].b?es:cycle(es)?.rim
			if(forkEnd&&(rim?.length!==1||rim[0].a!==rim[0].b))continue
			if(!rim||rim.some(e=>occupied.has(e.id)||ends(e).some(i=>path.includes(i)||g.nodes[i].masses.length)))continue
			if(!valid(rim)||f.runs.some(([y,l,z])=>im.v.subarray(y*im.width+l,y*im.width+z+1).some(Boolean)))continue
			const vertices=[...new Set(rim.flatMap(ends))]
			const external=[...new Set(vertices.flatMap(i=>incident[i]))].filter(e=>!rim.includes(e))
			const sides=external.filter(e=>labels(e).length)
			const levels=[...new Set(sides.flatMap(labels))]
			if(levels.some(l=>sides.filter(e=>labels(e).includes(l)).length!==2))continue
			if(!levels.length&&[0,st.rows.length].includes(band(f)))continue
			if(external.some(e=>!sides.includes(e)&&!ends(e).some(i=>incident[i].length===1)))continue
			if(!sides.length&&external.length)continue
			if(sides.some(e=>occupied.has(e.id)))continue
			if(sides.length&&!valid([...rim,...sides]))continue
			if(!rim.some(e=>e.lineIds.some(i=>free(i)&&ink(i).includes(e))))continue
			const startBand=band(g.nodes[root])
			if(startBand!==band(f)&&!vertices.some(i=>band(g.nodes[i])===startBand)&&!levels.some(l=>[startBand-1,startBand].includes(Number(l.split('/')[1]))))continue
			const peer=partner?.({ctx,im,staff,hs,bars,left,right,band,U,V,f,root,tip,incident,byId,valid,ink,occupied})
			if(partner&&!peer)continue
			options.push({staff,stem:null,proof:{peer,faces:[f.id],stroke:u.id,root,tip,line:lines[0],shaft:ids(shaft),rim:ids(rim),support:ids([...support,...sides])}})
		}
	}
	return options.filter(c=>!options.some(t=>t!==c&&(t.proof.stroke===c.proof.stroke||t.proof.faces[0]===c.proof.faces[0]||t.proof.rim.some(i=>c.proof.rim.includes(i))))).sort((a,b)=>a.proof.stroke-b.proof.stroke)
}
module.exports={detachedRings}
