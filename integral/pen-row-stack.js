'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=j=>at.get(j)||[]
	const leaf=j=>arms(j).length===1&&!g.nodes[j].masses.length
	const U=j=>g.nodes[j].x*r.frame.d[0]+g.nodes[j].y*r.frame.d[1]
	const on=(e,ids)=>edges.get(e.id).some(i=>ids.includes(i))
	const occupied=new Set([...r.beams,...r.barlines].flatMap(b=>b.lineIds||[]))
	for(const [tip,first] of at){
		if(!leaf(tip))continue
		const line=only(edges.get(first[0].id))
		if(line==null||occupied.has(line))continue
		const owners=r.stems.filter(s=>s.lineIds?.includes(line)),s=only(owners)
		if(owners.length&&(!s||s.beams.length||s.heads.length!==1))continue
		for(const staff of r.staves){
			if(s&&staff.id!==s.staff||staff.rows.some(t=>t.lineIds.includes(line)))continue
			const rows=staff.rows
			if(!arms(other(first[0],tip)).some(e=>on(e,rows[0].lineIds)))continue
			let j=tip,e=first[0]
			const path=[],heads=[],seen=new Set()
			for(const row of rows){
				if(seen.has(e.id))break
				seen.add(e.id)
				path.push(e)
				j=other(e,j)
				const n=g.nodes[j]
				if(n.masses.length)break
				const next=only(arms(j).filter(q=>q!==e&&edges.get(q.id).includes(line)&&(!on(q,row.lineIds)||n.through.some(p=>p.includes(e.id)&&p.includes(q.id)))&&!leaf(other(q,j))))
				if(!next)break
				const armsHere=arms(j).filter(q=>q!==e&&q!==next)
				const spurs=armsHere.filter(q=>leaf(other(q,j)))
				path.push(...spurs)
				const after=only(armsHere.filter(q=>on(q,row.lineIds)&&U(other(q,j))>U(j)))
				if(!after)break
				const before=armsHere.filter(q=>!spurs.includes(q)&&U(other(q,j))<U(j))
				if(before.length===1&&on(before[0],row.lineIds)&&n.through.some(pair=>pair.includes(after.id)&&pair.includes(before[0].id))){
					const k=other(before[0],j)
					if(arms(k).length>2&&n.through.some(pair=>pair.includes(e.id)&&pair.includes(next.id))){
						path.push(before[0],after)
						e=next
						continue
					}
				}
				if(!before.length||new Set(before.map(q=>other(q,j))).size!==1)break
				const branch=[...before]
				let v=other(before[0],j)
				while(!g.nodes[v].masses.length){
					const rest=arms(v).filter(t=>!branch.includes(t))
					const rail=only(rest.filter(q=>on(q,row.lineIds)&&U(other(q,v))<U(v)))
					if(rail){
						const tails=rest.filter(q=>q!==rail)
						if(!tails.length)break
						if(!tails.every(q=>leaf(other(q,v))||arms(other(q,v)).filter(t=>t!==q).every(t=>leaf(other(t,other(q,v))))))break
						heads.push({node:v,row:rows.indexOf(row),x:g.nodes[v].x,y:g.nodes[v].y})
						path.push(after,...branch,rail,...tails)
						for(const q of tails)path.push(...arms(other(q,v)).filter(t=>t!==q))
						break
					}
					const step=only(rest)
					if(!step||U(other(step,v))>=U(v))break
					branch.push(step)
					v=other(step,v)
				}
				if(heads.at(-1)?.node!==v)break
				e=next
			}
			if(heads.length<2||heads.at(-1).row!==rows.length-1||heads.some((h,i)=>h.row!==heads[0].row+i))continue
			const end=other(e,j)
			if(g.nodes[end].masses.length)continue
			path.push(e)
			if(s){
				const n=g.nodes[end]
				if(!s.headPoint||n.x!==s.headPoint[0]||n.y!==s.headPoint[1])continue
			}else{
				// The terminal branch must close the same stack on the same side.
				const crown=arms(end).filter(t=>t!==e&&!leaf(other(t,end)))
				const arm=only(crown)
				if(!arm)continue
				const v=other(arm,end),tails=arms(v).filter(t=>t!==arm)
				if(U(v)>=U(end)||g.nodes[v].masses.length||tails.length<2||!tails.every(t=>leaf(other(t,v))))continue
				heads.push({node:v,x:g.nodes[v].x,y:g.nodes[v].y})
				path.push(...arms(end).filter(t=>t!==e),...tails)
			}
			if(!path.every(t=>supported([t],g.nodes,im)))continue
			const ids=path.map(t=>t.id)
			const flags=s?r.signals.filter(t=>t.kind==='steag-ambiguu'&&t.stems?.includes(s.id)):[]
			if(flags.some(f=>only(f.stems)!==s.id||!f.items?.length||!f.items.every(t=>
				t.kind==='trăsătură'&&r.unexplained.find(q=>q.kind===t.kind&&q.id===t.id)?.edges.every(k=>ids.includes(k)))))continue
			out.push({staff:staff.id,line,tip,end,...(s?{stem:s.id}:{}),heads,edges:ids})
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.line===q.line||q.heads.some(h=>p.heads.some(t=>t.node===h.node)))))
}
function apply({res,relations:r},p){
	const source='pen-row-stack',next=items=>1+Math.max(-1,...items.map(t=>t.id))
	const shared={hypothesis:true,staff:p.staff,source}
	let s=r.stems.find(t=>t.id===p.stem)
	const flags=s?r.signals.filter(t=>t.kind==='steag-ambiguu'&&t.stems?.includes(s.id)):[]
	const prior=structuredClone({stem:s||null,flags,heads:s?r.heads.filter(h=>s.heads.includes(h.id)):[]})
	if(s){
		r.signals=r.signals.filter(t=>!flags.includes(t))
		s.alternatives=s.alternatives?.filter(t=>t.source!=='steag')||[]
		s.hypothesis=true
		for(const h of r.heads.filter(t=>s.heads.includes(t.id)))h.duration=null
	}else{
		const a=res.graph.nodes[p.tip],b=res.graph.nodes[p.end]
		s={...shared,id:next(r.stems),heads:[],lineIds:[p.line],beams:[],beamCount:0,alternatives:[],
			x1:a.x,y1:a.y,x2:b.x,y2:b.y,headPoint:[b.x,b.y],freePoint:[a.x,a.y]}
		r.stems.push(s)
	}
	for(const h of p.heads){
		const id=next(r.heads)
		r.heads.push({...shared,id,x:h.x,y:h.y,stems:[s.id],size:[0,0],pos:null,duration:null,alternatives:[{fill:'unresolved'}]})
		s.heads.push(id)
		r.links.headStem.push({stemId:s.id,headId:id,contact:'branch',hypothesis:true})
	}
	r.signals.push({...shared,kind:'acord-ambiguu',heads:[...s.heads],stems:[s.id],prior,proof:p})
}
module.exports={candidates,apply}
