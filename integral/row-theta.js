'use strict'
const {evidence}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const ids=a=>a.map(e=>e.id).sort((a,b)=>a-b)
function rowThetas(ctx,im){
	const {g,r,rows,isolated,free,raw}=ctx
	const {ink,valid,incident,strokes}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const used=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const pairs=new Map(),out=[]
	for(const e of g.edges){
		if(e.a===e.b)continue
		const key=ends(e).sort((a,b)=>a-b).join()
		if(!pairs.has(key))pairs.set(key,[])
		pairs.get(key).push(e)
	}
	for(const es of pairs.values()){
		if(es.length!==3||es.some(e=>used.has(e.id)))continue
		const ports=ends(es[0]).sort((a,b)=>U(g.nodes[a])-U(g.nodes[b]))
		const [a,b]=ports.map(i=>g.nodes[i])
		if(!(U(a)<U(b))||a.masses.length||b.masses.length)continue
		const between=p=>U(a)<U(p)&&U(p)<U(b)
		const outside=ports.flatMap(v=>incident[v].filter(e=>!es.includes(e)))
		if(outside.length!==3)continue
		const labels=e=>e.lineIds.filter(i=>rows.has(i)&&ink(i).includes(e)).map(i=>rows.get(i))
		const levels=[...new Set(labels(es[0]).concat(...es.slice(1).map(labels)))].filter(row=>ports.every(v=>outside.some(e=>ends(e).includes(v)&&labels(e).includes(row))))
		if(levels.length!==1)continue
		const [row]=levels,staff=Number(row.split('/')[0]),sides=outside.filter(e=>labels(e).includes(row))
		if(sides.length!==2||!valid([...es,...outside]))continue
		const arm=outside.find(e=>!sides.includes(e))
		const root=ends(arm).find(i=>ports.includes(i)),tip=ends(arm).find(i=>i!==root)
		if(used.has(arm.id)||sides.some(e=>used.has(e.id)))continue
		const faces=g.faces.filter(f=>between(f)&&es.filter(e=>f.boundary.edges.includes(e.id)).length>=2).sort((x,y)=>V(x)-V(y))
		if(faces.length!==2||faces.some(f=>!f.runs.length||f.runs.some(([y,l,z])=>im.v.subarray(y*im.width+l,y*im.width+z+1).some(Boolean))))continue
		const [top,bottom]=faces
		if(r.heads.some(h=>faces.some(f=>h.face===f.id)||between(h)&&V(top)<=V(h)&&V(h)<=V(bottom)))continue
		const carriers=arm.lineIds.filter(i=>ink(i).includes(arm))
		const linked=r.stems.filter(s=>s.lineIds.some(i=>carriers.includes(i)))
		const proof={ports,row,rim:ids(es),support:ids(sides),faces:faces.map(f=>f.id),arm:arm.id,root,tip}
		if(linked.length===1){
			const [s]=linked
			if(!isolated.includes(s)||s.staff!==staff||!s.headPoint||!s.freePoint||s.lineIds.length!==1)continue
			const hs=r.heads.filter(h=>s.heads.includes(h.id))
			if(!hs.length||hs.some(h=>between(h)&&V(h)>=V(top)&&V(h)<=V(bottom)))continue
			const [line]=s.lineIds
			const end=ink(line).flatMap(ends).find(i=>g.nodes[i].x===s.headPoint[0]&&g.nodes[i].y===s.headPoint[1])
			if(end==null||ports.includes(end)||end===tip)continue
			const near=V(g.nodes[end]),far=V(g.nodes[root])
			if(!hs.every(h=>(V(h)-near)*(V(h)-far)<0))continue
			const points=raw.get(line).points.filter(([x,y])=>(V({x,y})-near)*(V({x,y})-far)<=0)
			if(!points.length||!valid([{a:end,b:root,points}]))continue
			out.push({staff,stem:s.id,proof:{...proof,line,end}})
		}else if(!linked.length&&incident[tip].length===1&&!g.nodes[tip].masses.length){
			const lines=carriers.filter(i=>free(i)&&ink(i).length===1)
			const owners=strokes.filter(t=>!t.class&&t.edges.length===1&&t.edges[0]===arm.id&&!t.stemContacts?.length)
			if(lines.length!==1||owners.length!==1)continue
			out.push({staff,stem:null,proof:{...proof,line:lines[0],stroke:owners[0].id}})
		}
	}
	return out.filter(c=>!out.some(t=>t!==c&&(t.proof.arm===c.proof.arm||t.proof.faces.some(i=>c.proof.faces.includes(i))||c.stem!=null&&c.stem===t.stem))).sort((a,b)=>a.proof.arm-b.proof.arm)
}
module.exports={rowThetas}
