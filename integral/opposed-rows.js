'use strict'
const {evidence,chain}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a+e.b-v
const at=(n,p)=>p&&n.x===p[0]&&n.y===p[1]
const uniq=a=>[...new Set(a)]
function hooks(ctx,im){
	const {g,r,rows,free}=ctx,{incident,ink,byId,valid,strokes}=evidence(ctx,im)
	const arms=(v,row)=>incident[v].filter(e=>e.a!==e.b&&row.lineIds.some(i=>ink(i).includes(e)))
	const out=[]
	for(const s of ctx.isolated){
		if(!s.headPoint||!s.freePoint||s.heads.length!==1||s.lineIds.some(i=>rows.has(i)))continue
		const h=r.heads.find(t=>t.id===s.heads[0])
		if(!h||h.staff!==s.staff||h.stems.length!==1||h.duration!=null)continue
		// Locate the joint on the oriented path, excluding ink beyond the old head.
		const es=uniq(s.lineIds.flatMap(ink)),shaft=es.filter(e=>e.a!==e.b)
		const vs=chain(shaft)
		if(!vs)continue
		if(at(g.nodes[vs[0]],s.freePoint))vs.reverse()
		while(vs.length&&!at(g.nodes[vs[0]],s.headPoint))vs.shift()
		if(vs.length<2)continue
		if(!at(g.nodes[vs.at(-1)],s.freePoint))continue
		const joint=vs[1],tip=vs.at(-1)
		const route=es.filter(e=>ends(e).every(v=>vs.includes(v)))
		const loops=route.filter(e=>e.a===e.b)
		if(loops.length!==1||loops[0].a!==joint||!valid(route))continue
		const old=shaft.find(e=>ends(e).includes(vs[0])&&ends(e).includes(joint))
		const base=s.lineIds.filter(i=>ink(i).includes(old)),split=s.lineIds.filter(i=>!base.includes(i))
		if(!split.length||!base.length||!split.some(i=>ink(i).includes(shaft.find(e=>ends(e).includes(tip)))))continue
		if([...r.stems,...r.beams,...r.barlines].some(t=>t!==s&&t.lineIds.some(i=>s.lineIds.includes(i))))continue
		for(const staff of r.staves)for(const order of [staff.rows,[...staff.rows].reverse()]){
			if(staff.id===s.staff||vs.length>order.length||joint===tip)continue
			const seq=order.slice(0,vs.length)
			if(!vs.slice(1).every((v,i)=>arms(v,seq[i]).length>0))continue
			for(const head of incident[tip]){
				if(es.includes(head)||arms(tip,seq.at(-2)).includes(head)||!head.lineIds.some(free))continue
				const a=[...vs.slice(1),other(head,tip)]
				if(arms(a.at(-1),seq.at(-1)).length!==2)continue
				for(const u of strokes){
					if(u.edges.length!==seq.length||u.touches.stems.length||u.touches.heads.length||u.touches.beams.length||u.touches.barlines.length)continue
					const peer=u.edges.map(i=>byId.get(i)),path=chain(peer)
					if(!path)continue
					if(incident[path.at(-1)].length===1)path.reverse()
					if(incident[path[0]].length!==1||!valid(peer))continue
					const b=path.slice(1)
					if(!b.every((v,i)=>arms(v,seq[i]).length>0)||new Set([...a,...path]).size!==a.length+path.length)continue
					if([...a,...path].some(v=>g.nodes[v].masses.length))continue
					// Each pair of contacts has its own intact route along the same staff row.
					const links=[],witnesses=[]
					for(let i=0;i<seq.length;i++){
						const row=seq[i],across=[],seen=new Set(a.concat(path))
						let v=a[i]
						while(v!==b[i]){
							const options=arms(v,row).filter(e=>!peer.includes(e)&&!es.includes(e)&&!across.includes(e))
							const direct=options.filter(e=>other(e,v)===b[i])
							if(direct.length>1)break
							if(direct.length===1){across.push(direct[0]);v=b[i];break}
							const next=options.filter(e=>{
								const z=other(e,v)
								return !seen.has(z)&&incident[z].length===3&&incident[z].some(t=>t!==e&&r.stems.some(k=>k!==s&&k.staff===staff.id&&k.lineIds.some(j=>ink(j).includes(t))))
							})
							if(next.length!==1)break
							across.push(next[0])
							v=other(next[0],v)
							seen.add(v)
							const witness=incident[v].filter(t=>t!==next[0]&&r.stems.some(k=>k!==s&&k.staff===staff.id&&k.lineIds.some(j=>ink(j).includes(t))))
							if(witness.length!==1||!valid(witness))break
							witnesses.push(witness[0].id)
						}
						if(v!==b[i]||!valid(across))break
						links.push(across.map(e=>e.id))
					}
					if(links.length!==seq.length)continue
					const end=peer.find(e=>ends(e).includes(b.at(-1)))
					const lines=uniq(peer.filter(e=>e!==end).flatMap(e=>e.lineIds.filter(free)))
					if(peer.some(e=>e.lineIds.some(j=>!rows.has(j)&&!free(j)))||!lines.length||!end.lineIds.some(free)||!valid([head]))continue
					const edges=uniq([...route,head,...peer].map(e=>e.id))
					out.push({stem:s.id,staff:staff.id,base,split,lines,stroke:u.id,edges,links,witnesses,
						shared:joint,tips:[joint,path[0]],roots:[tip,b.at(-2)],bridges:[head.id,end.id]})
				}
			}
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&p.edges.some(i=>q.edges.includes(i))))
}
function merge({r,g},proof){
	const {stem,staff,base,split,lines,stroke,tips,roots,bridges}=proof
	const s=r.stems.find(t=>t.id===stem),joint=g.nodes[proof.shared]
	const u=r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===stroke)
	const signals=r.signals.flatMap((t,i)=>t.stems?.includes(stem)&&t.incidence?[{i,t}]:[])
	const before=structuredClone({s,u,signals})
	const [x1,y1]=s.headPoint
	r.stems[r.stems.indexOf(s)]={id:stem,staff:s.staff,heads:s.heads,beams:[],beamCount:0,
		lineId:base[0],lineIds:base,x1,y1,x2:joint.x,y2:joint.y,headPoint:s.headPoint,freePoint:[joint.x,joint.y],
		alternatives:s.alternatives,hypothesis:true}
	for(const {t} of signals)delete t.incidence
	const heads=[],stems=[]
	for(const [i,lineIds] of [split,lines].entries()){
		const a=g.nodes[roots[i]],b=g.nodes[tips[i]]
		const headId=1+Math.max(-1,...r.heads.map(h=>h.id)),stemId=1+Math.max(-1,...r.stems.map(t=>t.id))
		const pts=g.edges.find(e=>e.id===bridges[i]).points
		const l=pts[Math.floor((pts.length-1)/2)],d=pts[Math.floor(pts.length/2)]
		const x=(l[0]+d[0])/2,y=(l[1]+d[1])/2
		r.heads.push({id:headId,staff,x,y,size:[0,0],stems:[stemId],duration:null,alternatives:[{fill:'unresolved'}],hypothesis:true})
		r.stems.push({id:stemId,staff,lineId:lineIds[0],lineIds,x1:a.x,y1:a.y,x2:b.x,y2:b.y,
			headPoint:[a.x,a.y],freePoint:[b.x,b.y],heads:[headId],beams:[],beamCount:0,alternatives:[],hypothesis:true})
		r.links.headStem.push({stemId,headId,hypothesis:true,contact:'graph'})
		heads.push(headId)
		stems.push(stemId)
	}
	u.assignedStem=stems[1]
	u.touches.stems.push(stems[1])
	u.touches.heads.push(heads[1])
	r.signals.push({kind:'tije-opuse-candidate',source:'opposed-rows',stems:[stem,...stems],heads,
		items:[{kind:'trăsătură',id:stroke}],proof,before,hypothesis:true,
		readings:['tijă continuă și traseu neatribuit','tije opuse și două capete candidate'],
		note:'Contactele repetate permit separarea. Umplerea, vocile și duratele rămân deschise.'})
}
module.exports={hooks,merge}
