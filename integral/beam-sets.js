'use strict'
const {geometry}=require('./crossings')

// Restrict the pixel walk to the supporting edges and their own junctions.
// A path elsewhere on the page (for example via another staff) cannot help.
function continuous(edges,nodes,im){
	const w=im.width,pixels=new Set()
	for(const e of edges)for(const [x,y] of [...e.points,...nodes[e.a].pixels,...nodes[e.b].pixels]){
		const i=Math.round(x),j=Math.round(y),k=i+w*j
		if(i<0||i>=w||j<0||j>=im.height||!im.v[k])return false
		pixels.add(k)
	}
	if(!pixels.size)return false
	const seen=new Set([pixels.values().next().value])
	for(const k of seen)for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
		const x=k%w+dx,j=k+dx+dy*w
		if(x>=0&&x<w&&pixels.has(j))seen.add(j)
	}
	return seen.size===pixels.size
}
const subset=(a,b)=>a.every(i=>b.includes(i))
function families(links){
	const seen=new Set(),out=[]
	for(const id of links.keys()){
		if(seen.has(id))continue
		const group=new Set([id])
		for(const i of group)for(const [j,ts] of links)if(ts.some(t=>links.get(i).includes(t)))group.add(j)
		for(const j of group)seen.add(j)
		const sets=[...group].map(j=>links.get(j))
		const roots=sets.filter(a=>sets.every(b=>subset(b,a)))
		if(!roots.length||!sets.some(a=>a.length<roots[0].length))continue
		if(sets.some(a=>sets.some(b=>a.some(i=>b.includes(i))&&!subset(a,b)&&!subset(b,a))))continue
		out.push({beams:[...group],stems:roots[0]})
	}
	return out
}

// A partial beam ends freely, sharing a junction with one stem and
// the primary beam. Require both carriers to cross the same staff space.
function hooks(links,shared,edges,nodes,free,cuts,intersections){
	const out=[]
	for(const [id,stems] of links){
		if(stems.length!==2)continue
		const common=[...intersections(stems[0])].filter(k=>intersections(stems[1]).has(k))
		if(!common.some(k=>{
			const [staff,row]=k.split('/')
			return common.includes(staff+'/'+(+row+1))
		}))continue
		const options=[]
		for(const j of shared.get(id)){
			if(!free.has(j)||stems.includes(j)||cuts.get(j).size||intersections(j).size)continue
			const attached=stems.filter(t=>shared.get(j).has(t))
			if(attached.length!==1)continue
			const es=edges.get(j)
			if(!es.some(e=>e.lineIds.includes(id)&&e.lineIds.includes(attached[0])))continue
			const ends=es.flatMap(e=>[e.a,e.b]).filter(i=>nodes[i].degree===1)
			if(ends.length===1)options.push({line:j,attached})
		}
		if(options.length===1)out.push({beams:[id,options[0].line],stems,hook:options[0],common})
	}
	return out
}

// Extend a group only through an edge common to the beam and connector,
// followed at the same junction by an edge common to connector and stem.
function extensions(r,g,im,free,edges,shared,intersections){
	const {joined}=require('./junctions'),out=[]
	for(const b of r.beams){
		if(b.stems.length<2||b.lineIds.length!==1)continue
		const orig=b.stems.map(i=>r.stems.find(s=>s.id===i))
		if(orig.some(s=>!s.heads.length||s.beamCount!==1||s.beams.length!==1||s.staff!==orig[0].staff))continue
		const groups=r.beamGroups.filter(t=>t.some(i=>b.stems.includes(i)))
		if(groups.length!==1||!subset(groups[0],b.stems)||!subset(b.stems,groups[0]))continue
		const beam=b.lineIds[0],staff=orig[0].staff
		const choices=[]
		for(const e of edges.get(beam)||[])for(const via of e.lineIds.filter(i=>free.has(i))){
			if(!orig.some(s=>shared.get(via).has(s.lineId)))continue
			for(const a of edges.get(via)){
				if(a===e||![a.a,a.b].some(i=>i===e.a||i===e.b))continue
				for(const line of a.lineIds.filter(i=>i!==via&&free.has(i))){
					const cuts=[...intersections(line)]
					if(!cuts.every(k=>k.startsWith(staff+'/')))continue
					if(!cuts.some(k=>cuts.includes(staff+'/'+(Number(k.split('/')[1])+1))))continue
					for(const extension of shared.get(line)){
						if(extension===via||!free.has(extension)||!joined(free.get(line),free.get(extension),im))continue
						if(![beam,via,line,extension].every(i=>continuous(edges.get(i),g.nodes,im)))continue
						const pts=free.get(extension).points,xy=pts[pts.length>>1].map(Math.round)
						if(!im.v[xy[1]*im.width+xy[0]])continue
						choices.push({line,extension,via,xy,staff,attached:[beam]})
					}
				}
			}
		}
		if(choices.length===1)out.push({kind:'extension',existing:b.id,beams:[beam],notes:choices,staff})
	}
	return out
}

// A hook may branch after the beam junction. Walk each carrier from
// its own end of the shared edge, excluding transverse staff branches.
function splitHooks(links,edges,nodes,free,rows,intersections,im){
	const out=[]
	for(const [id,stems] of links){
		if(stems.length!==2||edges.get(id).length!==1)continue
		const [beam]=edges.get(id)
		if(!stems.every(i=>beam.lineIds.includes(i)))continue
		const common=[...intersections(stems[0])].filter(k=>intersections(stems[1]).has(k))
		const owners=new Set(common.map(k=>Number(k.split('/')[0])))
		if(owners.size!==1||!common.some(k=>{
			const [s,i]=k.split('/')
			return common.includes(s+'/'+(+i+1))
		}))continue
		const [staff]=owners,notes=[],hooks=[],starts=new Set()
		for(const line of stems){
			const es=edges.get(line)
			const paths=es.filter(e=>e!==beam&&!e.lineIds.some(i=>rows.has(i)||i!==line&&stems.includes(i)))
			const options=[]
			for(const start of [beam.a,beam.b]){
				let v=start
				const seen=new Set(),route=[],cuts=new Set(),branches=[]
				while(!seen.has(v)){
					seen.add(v)
					for(const e of es)if(e.a===v||e.b===v)for(const i of e.lineIds)if(rows.has(i))cuts.add(rows.get(i))
					const next=[]
					for(const e of paths){
						if(e.a!==v&&e.b!==v)continue
						const end=e.a===v?e.b:e.a
						if(seen.has(end))continue
						const other=e.lineIds.filter(i=>i!==line&&free.has(i))
						if(other.length===1){
							const [j]=other
							if(common.every(k=>cuts.has(k))){
								if(continuous([beam,...route,...edges.get(j)],nodes,im))
									options.push({start,extension:j,branches:[...branches]})
							}else if(!common.some(k=>cuts.has(k))&&route.length&&nodes[v].degree===3&&nodes[end].degree===1&&
								edges.get(j).length===1&&!intersections(j).size&&continuous([e,...route],nodes,im))branches.push(j)
						}else next.push({e,end})
					}
					if(next.length!==1)break
					route.push(next[0].e)
					v=next[0].end
				}
			}
			if(options.length!==1)break
			const [{start,extension,branches}]=options
			starts.add(start)
			hooks.push(...branches)
			const pts=free.get(extension).points,xy=pts[pts.length>>1].map(Math.round)
			if(!im.v[xy[1]*im.width+xy[0]])break
			notes.push({line,extension,xy,staff,attached:[id,...branches]})
		}
		if(notes.length===2&&starts.size===2&&hooks.length===1)
			out.push({kind:'split',staff,notes,beams:[id,...hooks]})
	}
	return out
}

function beamSets({relations:r,res},im){
	const {shape,meets}=geometry(im),g=res.graph
	const rows=new Map(r.staves.flatMap(t=>t.rows.flatMap((row,i)=>row.lineIds.map(id=>[id,t.id+'/'+i]))))
	const used=new Set([...r.stems,...r.barlines,...r.beams].flatMap(t=>t.lineIds))
	const free=new Map(res.lines.filter(l=>!rows.has(l.id)&&!used.has(l.id)).map(l=>[l.id,l]))
	const staff=res.lines.filter(l=>rows.has(l.id)).map(l=>[rows.get(l.id),shape(l.points)])
	const edges=new Map(),shared=new Map(),incident=g.nodes.map(()=>[])
	const beamLines=new Set(r.beams.flatMap(b=>b.lineIds))
	for(const e of g.edges){
		for(const i of [e.a,e.b])incident[i].push(e)
		for(const id of e.lineIds)if(free.has(id)||beamLines.has(id)){
			if(!edges.has(id)){edges.set(id,[]);shared.set(id,new Set())}
			edges.get(id).push(e)
			if(free.has(id))for(const j of e.lineIds)if(j!==id)shared.get(id).add(j)
		}
	}
	const cuts=new Map(),links=new Map()
	for(const [id,others] of shared)cuts.set(id,new Set([...others].filter(i=>rows.has(i)).map(i=>rows.get(i))))
	const cache=new Map()
	function intersections(id){
		if(!cache.has(id)){
			const line=shape(free.get(id).points)
			cache.set(id,new Set(staff.filter(([,s])=>meets(line,s)).map(([k])=>k)))
		}
		return cache.get(id)
	}
	for(const [id,others] of shared){
		if(!free.has(id)||cuts.get(id).size)continue
		const targets=[...others].filter(i=>cuts.get(i)?.size)
		if(targets.length<2)continue
		if(intersections(id).size)continue
		links.set(id,targets)
	}
	const out=[]
	const candidates=[...families(links),...hooks(links,shared,edges,g.nodes,free,cuts,intersections)]
	for(const {beams,stems,hook,common:crossings} of candidates){
		const members=id=>hook?.line===id?hook.attached:links.get(id)
		const common=crossings?crossings.filter(k=>{
			const [owner,i]=k.split('/').map(Number)
			return i===0||i===r.staves.find(t=>t.id===owner).rows.length-1
		}):[...cuts.get(stems[0])].filter(k=>stems.every(i=>cuts.get(i).has(k)))
		if(common.length!==1)continue
		const [owner,index]=common[0].split('/').map(Number)
		const t=r.staves.find(t=>t.id===owner)
		if(index!==0&&index!==t.rows.length-1)continue
		const row=t.rows[index],side=index===0?1:-1
		const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
		const inside=q=>side*(q[0]*r.frame.n[0]+q[1]*r.frame.n[1]-row.a-row.b*U(q))>0
		if(beams.some(i=>free.get(i).points.some(inside)))continue
		if([...beams,...stems].some(i=>!continuous(edges.get(i),g.nodes,im)))continue
		const notes=[]
		for(const line of stems){
			const l=free.get(line),tips=[l.points[0],l.points.at(-1)]
			const inner=tips.filter(inside)
			let xy,extension
			if(inner.length===1)xy=inner[0]
			else if(!inner.length){
				// Stop at the staff crossing unless a unique residual path
				// leaves the junction into the staff on the opposite side.
				const exits=new Set()
				for(const e of edges.get(line))if(e.lineIds.some(i=>rows.get(i)===common[0])){
					for(const v of [e.a,e.b])for(const a of incident[v])for(const j of a.lineIds){
						if(!free.has(j)||beams.includes(j)||stems.includes(j))continue
						if(free.get(j).points.every(inside))exits.add(j)
					}
				}
				if(exits.size!==1)break
				extension=[...exits][0]
				if(!continuous([...edges.get(line),...edges.get(extension)],g.nodes,im))break
				const pts=free.get(extension).points
				xy=pts[pts.length>>1]
			}else break
			xy=xy.map(Math.round)
			if(!im.v[xy[1]*im.width+xy[0]])break
			notes.push({line,xy,extension,staff:owner,attached:beams.filter(i=>members(i).includes(line))})
		}
		if(notes.length!==stems.length)continue
		notes.sort((a,b)=>U(a.xy)-U(b.xy))
		if(notes.some((a,i)=>i&&U(a.xy)===U(notes[i-1].xy)))continue
		if(beams.some(id=>{
			const positions=notes.flatMap((n,i)=>n.attached.includes(id)?[i]:[])
			return positions.at(-1)-positions[0]+1!==positions.length
		}))continue
		out.push({beams,notes,staff:owner,row:index,kind:hook?'hook':'nested'})
	}
	out.push(...splitHooks(links,edges,g.nodes,free,rows,intersections,im))
	out.push(...extensions(r,g,im,free,edges,shared,intersections))
	const supports=g=>[...g.beams,...g.notes.flatMap(n=>[n.line,n.extension,n.via].filter(i=>i!==undefined))]
	return out.filter(g=>{
		const ids=supports(g)
		return new Set(ids).size===ids.length&&!out.some(t=>t!==g&&supports(t).some(i=>ids.includes(i)))
	})
}
module.exports={continuous,families,hooks,beamSets}
