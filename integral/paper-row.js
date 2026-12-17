'use strict'
const {sealed}=require('./contact-position')
const {review:order}=require('./score-chord-order')

// A paper cell between staves may also border a hollow head.
// Check incidence against every row on the page, including other systems.
function review({relations:r,res:{graph:g}},im,prior){
	const rows=new Map(),edges=new Map(),cells=new Map()
	for(const st of r.staves)for(const [i,row] of st.rows.entries()){
		const key={staff:st.id,i,row}
		for(const id of row.lineIds){
			if(!rows.has(id))rows.set(id,new Set())
			rows.get(id).add(key)
		}
	}
	for(const f of g.faces||[]){
		const incidence=new Map()
		for(const id of f.boundary.edges){
			for(const line of g.edges[id].lineIds)for(const key of rows.get(line)||[]){
				if(!incidence.has(key))incidence.set(key,new Set())
				incidence.get(key).add(id)
			}
		}
		if(incidence.size!==1)continue
		const [[key,ids]]=incidence
		cells.set(f.id,{key,ids})
		for(const id of ids){
			if(!edges.has(id))edges.set(id,[])
			edges.get(id).push(f)
		}
	}
	const {d,n}=r.frame
	const side=(p,row)=>p.x*n[0]+p.y*n[1]-row.a-row.b*(p.x*d[0]+p.y*d[1])
	const proposals=[],conflicts=[]
	const previous=new Map(prior.heads.map(t=>[t.head,t]))
	for(const h of r.heads){
		if(!h.hollow)continue
		const faces=(g.faces||[]).filter(f=>h.face!=null?f.id===h.face:
			f.runs.some(([y,x,z])=>y===Math.round(h.y)&&x<=Math.round(h.x)&&Math.round(h.x)<=z))
		// If the reported site lies on ink, require that exact sample on
		// the common boundary. Do not select a nearby paper cell.
		let divider
		if(!faces.length&&h.face==null){
			const ids=[...edges.keys()].filter(id=>edges.get(id).length>=2&&g.edges[id].points.some(([x,y])=>
				Math.round(h.x)===Math.round(x)&&Math.round(h.y)===Math.round(y)))
			if(ids.length!==1)continue
			divider=ids[0]
			const incident=edges.get(divider)
			if(incident.length!==2)continue
			faces.push(incident[0])
		}
		if(faces.length!==1)continue
		const [f]=faces,cell=cells.get(f.id)
		if(!cell||cell.key.staff!==h.staff||!sealed(f,im))continue
		const {key,ids}=cell
		const others=new Set([...ids].flatMap(id=>edges.get(id)))
		const pairs=[]
		for(const b of others){
			if(b===f||cells.get(b.id).key!==key||side(f,key.row)*side(b,key.row)>=0||!sealed(b,im))continue
			const shared=[...ids].filter(id=>cells.get(b.id).ids.has(id))
			const intact=shared.filter(id=>g.edges[id].points.length&&g.edges[id].points.every(([x,y])=>
				im.v[Math.round(y)*im.width+Math.round(x)]))
			if(intact.length&&(divider===undefined||intact.includes(divider)))pairs.push({face:b.id,edges:intact})
		}
		if(!pairs.length)continue
		const old=previous.get(h.id),index=2*key.i
		const proof={head:h.id,staff:h.staff,index,face:f.id,pairs,...(divider===undefined?{}:{divider})}
		if(old&&(old.staff!==h.staff||!old.indices.includes(index)))conflicts.push(proof)
		else proposals.push(proof)
	}
	const heads=new Map(previous)
	for(const p of proposals)heads.set(p.head,{...heads.get(p.head),head:p.head,staff:p.staff,indices:[p.index],unassigned:true})
	const chordOrder=order(r,{heads:[...heads.values()]})
	return {conditional:true,reconstructed:false,assumptions:['correct-hollow-head-and-face','shared-row-divides-one-rim'],
		proposals,conflicts,chordOrder}
}
module.exports={review}
