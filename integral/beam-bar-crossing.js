'use strict'
const {evidence}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a+e.b-v
const one=a=>a.length===1?a[0]:undefined
const distinct=a=>[...new Set(a)]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
function barCrossings(ctx,im){
	const {g,r,rows,free,isolated}=ctx
	const {incident,ink,valid,strokes}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const u=v=>U(g.nodes[v])
	const at=(v,p)=>p&&g.nodes[v].x===p[0]&&g.nodes[v].y===p[1]
	const through=(v,a,b)=>a!==b&&g.nodes[v].through.some(pair=>pair.includes(a.id)&&pair.includes(b.id))
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const clear=e=>!claimed.has(e.id)&&valid([e])
	const options=[]
	// Keep the full graph. Ignore loops only while enumerating routes
	// between distinct ports. Parallel edges must have a unique ink owner.
	function walk(v,line,step,targets){
		const stack=[{vertices:[v],edges:[],e:step}],paths=[]
		while(stack.length&&paths.length<2){
			const {vertices,edges,e}=stack.pop(),next=other(e,vertices.at(-1))
			if(vertices.includes(next))continue
			const path={vertices:[...vertices,next],edges:[...edges,e]}
			if(targets.get(next)?.terminal){
				paths.push(path)
				continue
			}
			const forward=incident[next].filter(t=>t.lineIds.includes(line)&&!path.vertices.includes(other(t,next)))
			for(const j of distinct(forward.map(t=>other(t,next)))){
				const bundle=forward.filter(t=>other(t,next)===j)
				const edge=one(bundle)||one(bundle.filter(t=>ink(line).includes(t)))
				if(!edge)return
				stack.push({...path,e:edge})
			}
		}
		const path=one(paths)
		if(path?.edges.every(clear))return path
	}
	function beamPath(base,staff,shaft){
		const targets=new Map()
		for(const s of isolated.filter(t=>t.staff===staff)){
			for(const role of ['freePoint','headPoint']){
				const v=one(distinct(s.lineIds.flatMap(i=>ctx.edges.get(i)).flatMap(ends)).filter(j=>at(j,s[role])))
				if(v===undefined)continue
				const leg=one(incident[v].filter(e=>e.lineIds.some(i=>s.lineIds.includes(i))))
				if(!leg||!clear(leg))continue
				if(targets.has(v))return
				targets.set(v,{s,role,leg,terminal:role==='freePoint'&&s.heads.length===1})
			}
		}
		const paths=[]
		for(const line of distinct(incident[base].flatMap(e=>e.lineIds)).filter(free)){
			const sides=incident[base].filter(e=>e.lineIds.includes(line))
			if(sides.length!==2||!through(base,...sides))continue
			const halves=sides.map(e=>walk(base,line,e,targets))
			if(halves.some(t=>!t))continue
			const [a,b]=halves
			const vertices=[...a.vertices.slice(1).reverse(),...b.vertices],es=[...a.edges,...b.edges]
			if(distinct(vertices).length!==vertices.length||!valid(es)||es.some(e=>shaft.includes(e)))continue
			if(vertices.some((v,i)=>i&&u(v)<=u(vertices[i-1])))vertices.reverse()
			if(vertices.some((v,i)=>i&&u(v)<=u(vertices[i-1])))continue
			const ports=vertices.filter(v=>targets.has(v)),members=ports.map(v=>targets.get(v))
			const reversed=one(members.filter(t=>t.role==='headPoint'))
			if(!reversed||reversed.s.heads.length!==2||members.some(t=>t!==reversed&&!t.terminal))continue
			if(members.some(t=>es.includes(t.leg))||distinct(members.map(t=>t.s.id)).length!==members.length)continue
			const s=reversed.s,flag=one(r.signals.filter(t=>t.kind==='steag-ambiguu'&&one(t.stems)===s.id&&t.heads?.length===1))
			if(!flag||!s.heads.includes(flag.heads[0]))continue
			const retired=flag.heads[0],keep=s.heads.find(i=>i!==retired)
			const h=r.heads.find(t=>t.id===retired),retained=r.heads.find(t=>t.id===keep)
			if(h?.stems.length!==1||!retained?.hypothesis||r.links.accidentalHead?.some(t=>t.headId===retired))continue
			const index=ports.findIndex(v=>u(v)>u(base))
			if(index<=0)continue
			const owners=members.map(t=>t===reversed?keep:t.s.heads[0])
			if(r.heads.some(t=>t.staff===staff&&t.id!==retired&&!owners.includes(t.id)&&u(ports[0])<U(t)&&U(t)<u(ports.at(-1))))continue
			paths.push({beam:line,track:ids(es),ports,legs:ids(members.map(t=>t.leg)),members:members.map(t=>t.s.id),owners,
				index,reverse:s.id,retired,keep,flag:r.signals.indexOf(flag)})
		}
		return one(paths)
	}
	for(const bar of r.barlines){
		const staff=one(bar.staves),line=one(bar.lineIds)
		if(staff===undefined||line===undefined||bar.multi)continue
		const vertices=distinct(ctx.edges.get(line).flatMap(ends))
		const tips=[[bar.x1,bar.y1],[bar.x2,bar.y2]].map(p=>one(vertices.filter(v=>at(v,p))))
		if(tips.includes(undefined))continue
		for(const root of tips){
			const base=tips.find(v=>v!==root)
			const rays=incident[root].filter(e=>incident[other(e,root)].length===1&&!g.nodes[other(e,root)].masses.length)
			if(rays.length!==3||!rays.every(clear))continue
			const sorted=rays.slice().sort((a,b)=>u(other(a,root))-u(other(b,root)))
			const [left,head,right]=sorted,arms=[left,right]
			if(!(u(other(left,root))<u(root)&&u(root)<u(other(right,root))))continue
			if(sorted.some((e,i)=>i&&u(other(sorted[i-1],root))>=u(other(e,root))))continue
			const records=sorted.map(e=>one(strokes.filter(t=>one(t.edges)===e.id&&!t.class&&t.touches.barlines.includes(bar.id))))
			if(records.some(t=>!t))continue
			const headLine=one(head.lineIds.filter(i=>free(i)&&ink(i).includes(head)))
			if(headLine===undefined)continue
			const shaft=[],crossings=[]
			let v=root,e=one(incident[root].filter(e=>!rays.includes(e)&&e.lineIds.includes(line)))
			while(e&&!shaft.includes(e)&&clear(e)){
				shaft.push(e)
				v=other(e,v)
				if(v===base)break
				const next=one(incident[v].filter(t=>through(v,t,e)&&t.lineIds.includes(line)))
				const sides=incident[v].filter(t=>t!==e&&t!==next)
				if(!next||sides.length!==2||!through(v,...sides)||!sides.every(clear))break
				const row=one(distinct(sides[0].lineIds.map(i=>rows.get(i)).filter(i=>i?.startsWith(staff+'/')&&sides[1].lineIds.some(j=>rows.get(j)===i))))
				if(!row)break
				crossings.push({v,row,edges:ids(sides)})
				e=next
			}
			if(v!==base||!crossings.length||!valid(shaft))continue
			const path=beamPath(base,staff,shaft)
			if(!path)continue
			const samples=head.points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1])
			const mean=j=>samples.reduce((a,p)=>a+p[j],0)/samples.length
			const p={x:mean(0),y:mean(1)}
			const st=r.staves.find(t=>t.id===staff)
			if(!st.rows.every(l=>(V(p)-l.a-l.b*U(p))*(V(g.nodes[base])-V(p))<0))continue
			const hs=path.owners.map(i=>r.heads.find(t=>t.id===i))
			hs.splice(path.index,0,p)
			if(hs.some((t,i)=>i&&U(t)<=U(hs[i-1])))continue
			options.push({...path,...p,bar:bar.id,line,staff,root,base,shaft:ids(shaft),crossings,
				headLine,headEdge:head.id,arms:ids(arms),records:records.map(t=>t.id)})
		}
	}
	return options.filter(c=>!options.some(t=>t!==c&&(t.bar===c.bar||t.beam===c.beam||t.members.some(i=>c.members.includes(i)))))
}
module.exports={barCrossings}
