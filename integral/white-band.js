'use strict'
const {cut}=require('./space-cut')
const {mapPaper}=require('./white-map')
function observe(input,im,prior,atlas=mapPaper(im)){
	const {relations:r,res:{lines}}=input,{d,n}=r.frame
	const {regions,labels}=atlas
	const map=new Map(lines.map(l=>[l.id,l])),rows=new Map()
	function samples(row){
		if(rows.has(row))return rows.get(row)
		const points=new Map()
		for(const id of row.lineIds)for(const [x,y] of map.get(id)?.points||[]){
			const k=Math.round(x)+im.width*Math.round(y)
			if(im.v[k])points.set(k,id)
		}
		rows.set(row,points)
		return points
	}
	const out=[]
	for(const t of prior.heads){
		const h=r.heads.find(p=>p.id===t.head)
		if(!h||h.hollow!==false||h.staff!==t.staff||t.indices.length<2)continue
		const st=r.staves.find(s=>s.id===t.staff)
		const u=h.x*d[0]+h.y*d[1],v=h.x*n[0]+h.y*n[1]
		const i=st.rows.findIndex(row=>row.a+row.b*u>v)
		if(i<1)continue
		const pair=st.rows.slice(i-1,i+1)
		const cuts=pair.map((row,k)=>cut(h,n,k?1:-1,im,samples(row)))
		if(!cuts.every(Boolean))continue
		const ids=new Set(cuts.flatMap(c=>c.paper.map(([x,y])=>labels[x+y*im.width])))
		const [region]=ids
		if(ids.size!==1||region<0||regions[region].border)continue
		out.push({head:h.id,staff:h.staff,region,index:2*i-1,cuts})
	}
	const groups=new Map()
	for(const q of out){
		const st=r.staves.find(s=>s.id===q.staff)
		const rows=st.rows.slice((q.index-1)/2,(q.index+3)/2)
		if(!groups.has(q.region))groups.set(q.region,[])
		groups.get(q.region).push({q,rows})
	}
	const invalid=new Set()
	for(let y=0;y<im.height;y++)for(let x=0;x<im.width;){
		const id=labels[y*im.width+x],first=x
		do{x++}while(x<im.width&&labels[y*im.width+x]===id)
		if(!groups.has(id))continue
		for(const {q,rows:[top,bottom]} of groups.get(id)){
			if(invalid.has(q))continue
			for(const j of [first,x-1]){
				const u=j*d[0]+y*d[1],v=j*n[0]+y*n[1]
				if(v<=top.a+top.b*u||v>=bottom.a+bottom.b*u)invalid.add(q)
			}
		}
	}
	return out.filter(q=>!invalid.has(q))
}
// The white component locates a site, but rests and flags occupy spaces too.
// Use only evidence that predates the white pass. A new claim cannot
// bootstrap its own support through a cycle of beam links.
function owner(input,im,h){
	if(!Number.isFinite(h.x+h.y))return
	const {relations:r,res:{graph:g}}=input
	const contains=(m,p)=>m.runs.some(([y,x,z])=>y===Math.round(p.y)&&x<=Math.round(p.x)&&Math.round(p.x)<=z)
	const masses=g.masses.filter(m=>contains(m,h))
	let mass
	if(masses.length===1){
		const [m]=masses
		if(!r.heads.some(p=>p!==h&&contains(m,p))&&m.runs.every(([y,x,z])=>{
			for(let j=x;j<=z;j++)if(!im.v[y*im.width+j])return false
			return true
		}))mass=m.id
	}
	return mass
}
function support(input,im,h,anchors){
	const r=input.relations,mass=owner(input,im,h)
	const links=[]
	for(const stem of r.stems){
		if(!h.stems.includes(stem.id)||!stem.heads.includes(h.id))continue
		for(const beam of r.beams){
			if(!stem.beams.includes(beam.id)||!beam.stems.includes(stem.id))continue
			for(const other of r.stems){
				if(other===stem||!beam.stems.includes(other.id)||!other.beams.includes(beam.id))continue
				for(const id of other.heads){
					const p=r.heads.find(p=>p.id===id)
					if(id===h.id||p?.staff!==h.staff||!p.stems.includes(other.id))continue
					const anchorMass=anchors.has(id)?undefined:owner(input,im,p)
					if(!anchors.has(id)&&anchorMass===undefined)continue
					links.push({stem:stem.id,beam:beam.id,other:other.id,anchor:id,anchorMass})
				}
			}
		}
	}
	return {mass,links}
}
function review(input,im,prior,paper,core,space){
	const heads=new Map(prior.heads.map(t=>[t.head,t]))
	const apply=t=>heads.set(t.head,{head:t.head,staff:t.staff,indices:[t.index],unassigned:true})
	for(const t of [...paper.proposals,...core.proposals,...space.proposals])apply(t)
	const anchors=new Set([...heads.values()].filter(t=>t.indices.length===1).map(t=>t.head))
	const proposals=[],unresolved=[],conflicts=[]
	const atlas=mapPaper(im)
	for(const t of observe(input,im,prior,atlas)){
		const d=heads.get(t.head)
		if(!d.indices.includes(t.index)){conflicts.push(t);continue}
		if(anchors.has(t.head))continue
		const h=input.relations.heads.find(p=>p.id===t.head)
		const proof=support(input,im,h,anchors)
		if(proof.mass===undefined&&!proof.links.length){
			const end=require('./white-terminal').terminal(input,im,h,t)
			if(end)proof.terminal=end
			else{
				const island=require('./white-island').isolatedSite(input,im,atlas,h,t)
				if(island)proof.island=island
				else{
					const crossing=require('./white-crossing').crossing(input,im,h,t)
					if(!crossing){unresolved.push(t);continue}
					proof.crossing=crossing
				}
			}
		}
		proposals.push({...t,...proof})
		apply(t)
	}
	const chordOrder=require('./score-chord-order').review(input.relations,{heads:[...heads.values()]})
	return {conditional:true,reconstructed:false,proposals,unresolved,conflicts,chordOrder,
		assumptions:['correct-staff-and-rows','closed-paper-band','correct-head-mass-beam-terminal-or-island-ownership']}
}
module.exports={observe,owner,support,review}
