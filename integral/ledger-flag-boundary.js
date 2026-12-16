'use strict'
const {evidence,chain}=require('./beam-lanes')
const {span}=require('./bridge-path')
const ends=e=>[e.a,e.b]
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
const at=(n,p)=>p&&n.x===p[0]&&n.y===p[1]
const project=([a,b])=>({x,y})=>a*x+b*y
const between=(a,b,x)=>a<x&&x<b||b<x&&x<a
function boundary(ctx,w,s){
	const {r,g,rows}=ctx,{ink,incident,valid}=w
	const [line]=s.lineIds
	if(s.lineIds.length!==1||rows.has(line)||[...r.barlines,...r.beams,...r.stems.filter(t=>t!==s)].some(t=>t.lineIds.includes(line)))return
	const es=ink(line),vs=sorted(es.flatMap(ends))
	const tips=[s.headPoint,s.freePoint].map(p=>vs.find(v=>at(g.nodes[v],p)))
	if(tips.includes(undefined)||tips[0]===tips[1])return
	const path=span(es,tips)
	if(!path||path.vertices.some(v=>g.nodes[v].masses.length))return
	const route=path.route.flatMap(a=>a.edges)
	if(!valid(route))return
	const staff=r.staves.find(t=>t.id===s.staff)
	const names=staff.rows.map((_,j)=>staff.id+'/'+j),marks=[]
	for(const v of path.vertices){
		const branches=incident[v].filter(e=>!route.includes(e))
		if(!branches.length)continue
		if(v===tips[0]&&branches.every(e=>incident[e.a+e.b-v].length===1))continue
		const labels=sorted(branches.flatMap(e=>e.lineIds.filter(i=>rows.has(i)).map(i=>names.indexOf(rows.get(i)))))
		if(branches.length!==2||labels.length!==1||labels[0]<0||!branches.every(e=>valid([e])&&e.lineIds.some(i=>rows.has(i))))return
		if(branches[0].a+branches[0].b===branches[1].a+branches[1].b)return
		marks.push({site:v,row:labels[0],branches:sorted(branches.map(e=>e.id))})
	}
	const order=marks.map(m=>m.row)
	if(order[0]>order.at(-1))order.reverse()
	if(names.slice(1,-1).some((_,j)=>!order.includes(j+1))||order.some((v,i)=>v!==order[0]+i))return
	if(!order.includes(0)&&!order.includes(names.length-1))return
	return {line,tips,edges:sorted(route.map(e=>e.id)),marks}
}
function hooks(ctx,im){
	const {r,g,free,rows}=ctx,w=evidence(ctx,im),{incident,strokes,valid,byId,ink}=w
	const U=project(r.frame.d),V=project(r.frame.n),out=[]
	const loose=strokes.filter(t=>!t.class&&t.assignedStem==null&&!t.touches.stems.length&&!t.touches.heads.length&&
		!t.touches.beams.length&&!t.touches.barlines.length)
	const pieces=[]
	for(const t of loose){
		const es=t.edges.map(i=>byId.get(i)),path=chain(es)
		if(!path||path.some(v=>g.nodes[v].masses.length)||!valid(es))continue
		const lines=t.lineIds.filter(i=>free(i)&&ink(i).length===es.length&&ink(i).every(e=>es.includes(e)))
		if(lines.length!==1||r.symbols.some(q=>q.lineIds?.includes(lines[0])||q.edges?.some(i=>t.edges.includes(i))))continue
		if(incident[path[0]].length!==1)path.reverse()
		if(incident[path[0]].length!==1||incident[path.at(-1)].length===1)continue
		pieces.push({t,es,path,line:lines[0]})
	}
	for(const s of ctx.isolated){
		if(s.heads.length!==1||s.beamCount!==0||!r.signals.some(t=>t.kind==='cap-prin-gol'&&t.stems.includes(s.id)))continue
		const h=r.heads.find(q=>q.id===s.heads[0])
		if(!h||h.hollow!==false||h.stems.length!==1||h.stems[0]!==s.id)continue
		const links=r.links.headStem.filter(t=>t.headId===h.id||t.stemId===s.id)
		if(links.length!==1||links[0].headId!==h.id||links[0].stemId!==s.id)continue
		if(r.signals.some(t=>t.stems?.includes(s.id)&&t.kind!=='cap-prin-gol'&&
			(t.kind!=='grindă-ambiguă'||t.stems.length===1)))continue
		if(r.links.beamStem.some(t=>t.stemId===s.id)||r.beams.some(t=>t.stems.includes(s.id)))continue
		const bar=boundary(ctx,w,s)
		if(!bar)continue
		for(const ledger of strokes.filter(t=>t.class==='linie-suplimentară'&&t.ledgerHeads?.length===1&&t.ledgerHeads[0]===h.id)){
			const le=ledger.edges.map(i=>byId.get(i)),lp=chain(le)
			if(!lp||!valid(le)||![lp[0],lp.at(-1)].every(v=>incident[v].length===1))continue
			const left=g.nodes[lp[0]],right=g.nodes[lp.at(-1)],inside=n=>between(U(left),U(right),U(n))
			if(!inside(h)||bar.tips.some(v=>inside(g.nodes[v]))||r.heads.some(q=>q!==h&&q.staff===s.staff&&inside(q)))continue
			for(const a of pieces){
				if(!a.path.every(v=>inside(g.nodes[v]))||a.path.length<3)continue
				const [start,...rest]=a.path,root=rest.at(-1),first=rest.at(-2)
				if(![left,right].every(n=>between(V(h),V(g.nodes[start]),V(n))))continue
				for(const b of pieces){
					if(b===a||!inside(g.nodes[b.path[0]])||b.path.length<3||b.path[1]!==root||b.path.slice(2).some(v=>a.path.includes(v)))continue
					const end=b.path.at(-1)
					const bridges=incident[first].filter(e=>ends(e).includes(end)&&valid([e]))
					if(bridges.length!==1)continue
					const [bridge]=bridges,back=b.es.find(e=>ends(e).includes(root)&&ends(e).includes(b.path[2]))
					const row=e=>sorted(e.lineIds.filter(i=>rows.get(i)?.startsWith(s.staff+'/')).map(i=>Number(rows.get(i).split('/')[1])))
					const x=row(bridge),y=row(back)
					if(x.length!==1||y.length!==1||Math.abs(x[0]-y[0])!==1)continue
					const cycle=[bridge,...a.es.filter(e=>ends(e).includes(first)&&ends(e).includes(root)),...b.es.filter(e=>!ends(e).includes(b.path[0]))]
					const faces=g.faces.filter(f=>cycle.every(e=>f.boundary.edges.includes(e.id)))
					if(faces.length!==1||!valid([...a.es,...b.es,bridge]))continue
					out.push({stem:s.id,head:h.id,bar,ledger:ledger.id,shaft:a.t.id,flag:b.t.id,lines:[a.line,b.line],
						tips:[start,b.path[0]],bridge:bridge.id,face:faces[0].id,rows:[x[0],y[0]],edges:sorted([...a.es,...b.es,bridge,...le].map(e=>e.id))})
				}
			}
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.stem===q.stem||p.edges.some(i=>q.edges.includes(i)))))
}
function merge({r,g,raw},proof){
	const {stem,head,bar,shaft,flag,tips,lines}=proof
	const s=r.stems.find(t=>t.id===stem),h=r.heads.find(q=>q.id===head)
	const signals=r.signals.flatMap((t,i)=>t.stems?.includes(stem)?[{i,t}]:[])
	const records=r.unexplained.filter(u=>u.touches.stems.includes(stem)||u.kind==='trăsătură'&&[shaft,flag].includes(u.id))
	const before=structuredClone({s,h,signals,records,links:r.links.headStem})
	const id=1+Math.max(-1,...r.barlines.map(t=>t.id))
	const U=project(r.frame.d),staff=r.staves.find(q=>q.id===s.staff)
	const mid=(U(g.nodes[bar.tips[0]])+U(g.nodes[bar.tips[1]]))/2
	r.barlines.push({id,lineId:bar.line,lineIds:[bar.line],edges:bar.edges,staves:[s.staff],
		x1:s.x1,y1:s.y1,x2:s.x2,y2:s.y2,U:mid,u:{[s.staff]:(mid-staff.U0)/staff.S},
		thickness:raw.get(bar.line).thickness,multi:false,hypothesis:true,proof:bar})
	r.staffSignals.push({kind:'limită-candidată',barline:id,staves:[s.staff],hypothesis:true,
		note:'Traseu prin rândurile interioare. Contactul exterior incomplet lasă măsurile deschise.'})
	const [a,b]=tips.map(i=>g.nodes[i])
	const u=((U(a)+U(b))/2-staff.U0)/staff.S
	r.stems[r.stems.indexOf(s)]={id:stem,staff:s.staff,lineId:lines[0],lineIds:lines,heads:[head],beams:[],beamCount:0,
		x1:a.x,y1:a.y,x2:b.x,y2:b.y,u,headPoint:[a.x,a.y],freePoint:[b.x,b.y],hypothesis:true,
		alternatives:[{beamCount:1,source:'steag'}]}
	h.hypothesis=true
	h.duration=null
	r.links.headStem=r.links.headStem.map(t=>t.stemId===stem?{stemId:stem,headId:head,contact:'detached',hypothesis:true}:t)
	for(const u of records){
		if(u.touches.stems.includes(stem)){
			u.touches.stems=u.touches.stems.filter(i=>i!==stem)
			u.stemContacts=u.stemContacts.filter(t=>t.stem!==stem)
			u.touches.barlines.push(id)
		}else{
			u.touches.stems.push(stem)
			if(u.id===shaft)u.assignedStem=stem
		}
	}
	for(const {i,t} of signals){
		if(t.kind==='cap-prin-gol')continue
		const active={...t,stems:t.stems.filter(i=>i!==stem)}
		if(t.heads)active.heads=t.heads.filter(i=>i!==head)
		r.signals[i]=active
	}
	r.signals.push({kind:'steag-ambiguu',source:'ledger-flag-boundary',stems:[stem],heads:[head],flags:1,
		items:[{kind:'trăsătură',id:flag}],readings:['fără steag','1 steag'],proof,before,hypothesis:true,
		note:'Circuit prin rânduri și cap separat de tijă. Apartenența și durata rămân ipoteze.'})
}
module.exports={hooks,merge,boundary}
