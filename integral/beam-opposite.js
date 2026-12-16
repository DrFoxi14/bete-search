'use strict'
const {evidence}=require('./beam-lanes')
const {continuous}=require('./beam-sets')
const ends=e=>[e.a,e.b]
const unique=a=>[...new Set(a)]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
function opposite(ctx,im){
	const {g,r,edges,rows,free}=ctx,{incident,ink,valid,byId}=evidence(ctx,im)
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[])),out=[]
	for(const signal of r.signals){
		const c=signal.proof
		if(signal.kind!=='grindă-ambiguă'||!c?.joint?.contact||!c.gates||!c.tracks)continue
		const s=r.stems.find(t=>t.id===c.other)
		if(!s||s.beams.length!==1||s.beams[0]!==signal.beams[0])continue
		const track=c.tracks[0].map(i=>byId.get(i))
		if(!valid(track)||track.some(e=>claimed.has(e.id)))continue
		const shaft=unique(s.lineIds.flatMap(ink)),tip=c.joint.tip
		if(shaft.some(e=>claimed.has(e.id)))continue
		const proof={stem:s.id,beam:s.beams[0],staff:s.staff,tip,track:ids(track)}
		if(c.joint.contact==='mass'){
			if(s.heads.length||s.headPoint||s.freePoint||shaft.length!==1||!ends(shaft[0]).includes(tip)||!valid(shaft))continue
			const other=shaft[0].a+shaft[0].b-tip
			if(g.nodes[other].masses.length!==1||!g.masses[c.joint.mass].nodes.includes(tip))continue
			const m=g.masses[g.nodes[other].masses[0]]
			if(m.id===c.joint.mass||!m.nodes.includes(other)||m.through.length!==1||m.lobes.length!==1)continue
			if(r.symbols.some(t=>t.masses?.includes(m.id))||r.signals.some(t=>t.items?.some(a=>a.kind==='masă'&&a.id===m.id)))continue
			const boundary=unique(m.nodes.flatMap(v=>incident[v])).filter(e=>ends(e).some(v=>!m.nodes.includes(v)))
			const row=boundary.filter(e=>m.through[0].includes(e.id))
			if(row.length!==2||boundary.length!==3||!boundary.includes(shaft[0])||row.includes(shaft[0]))continue
			if(!row[0].lineIds.some(i=>row[1].lineIds.includes(i)&&rows.get(i)?.startsWith(s.staff+'/')))continue
			if(boundary.some(e=>claimed.has(e.id)||!valid([e])))continue
			const points=[]
			for(const [y,l,h] of m.runs)for(let x=l;x<=h;x++)points.push([x,y])
			if(!points.length||!continuous(m.nodes.map(v=>({a:other,b:v,points})),g.nodes,im))continue
			out.push({...proof,source:'mass',other,mass:m.id,x:m.x,y:m.y,edges:ids(boundary)})
		}else if(c.joint.contact==='disputed'){
			if(s.heads.length!==1||!s.headPoint||!s.freePoint||!valid(shaft))continue
			const h=r.heads.find(t=>t.id===s.heads[0])
			if(!h?.hollow||h.stems.length!==1||h.stems[0]!==s.id||r.links.accidentalHead?.some(t=>t.headId===h.id))continue
			// A staff path and a beam path bound the same face at the
			// proposed hollow head. Keep that reading as an alternative.
			const faces=g.faces.filter(f=>f.boundary.edges.some(i=>{
				const e=byId.get(i)
				return track.includes(e)&&ends(e).includes(tip)&&incident[tip].some(t=>t!==e&&ends(t).includes(e.a+e.b-tip)&&
					f.boundary.edges.includes(t.id)&&t.lineIds.some(k=>rows.get(k)?.startsWith(s.staff+'/')))
			}))
			if(!faces.length)continue
			const candidates=[]
			for(const e of unique(s.lineIds.flatMap(i=>edges.get(i)))){
				if(shaft.includes(e)||!valid([e])||claimed.has(e.id))continue
				const [joint]=ends(e).filter(v=>incident[v].some(t=>shaft.includes(t)))
				if(joint===undefined||incident[e.a+e.b-joint].length!==1)continue
				const branches=incident[joint].filter(t=>t!==e&&ends(t).some(v=>g.nodes[v].x===s.freePoint[0]&&g.nodes[v].y===s.freePoint[1]))
				if(branches.length!==1||!g.nodes[joint].through.some(pair=>pair.includes(branches[0].id)&&shaft.some(t=>pair.includes(t.id))))continue
				for(const line of e.lineIds.filter(free)){
					const gaps=g.gaps.filter(t=>t.line===line),body=ink(line)
					if(gaps.length!==1||body.length!==1||edges.get(line).length!==2||body.includes(e)||!valid(body))continue
					const [part]=body
					if(claimed.has(part.id)||!ends(part).every(v=>incident[v].length===1&&!g.nodes[v].masses.length))continue
					const owners=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.includes(part.id))
					if(owners.length!==1||r.signals.some(t=>t.items?.some(a=>a.kind==='trăsătură'&&a.id===owners[0].id)))continue
					const average=j=>part.points.reduce((n,p)=>n+p[j],0)/part.points.length
					candidates.push({...proof,source:'gap',head:h.id,line,gap:gaps[0],faces:faces.map(f=>f.id).sort((a,b)=>a-b),
						x:average(0),y:average(1),edges:ids([...shaft,e,part]),stroke:owners[0].id})
				}
			}
			if(candidates.length===1)out.push(candidates[0])
		}
	}
	return out.filter(c=>!out.some(t=>t!==c&&(t.stem===c.stem||t.edges.some(i=>c.edges.includes(i)))))
}
module.exports={opposite}
