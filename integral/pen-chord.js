'use strict'
const {supported}=require('./anchor-cycle')
const {enclosed}=require('./fill-ink')
const {primitives}=require('./pen-motifs')
const only=a=>a.length===1?a[0]:undefined
const end=(n,p)=>p&&n.x===p[0]&&n.y===p[1]

function traverse(g,start,ids,rows,edges){
	const route=[],visits=[],seen=new Set([start])
	let v=start
	for(;;){
		const incoming=route.at(-1),node=g.nodes[v]
		const onward=ids.filter(i=>i!==incoming&&[g.edges[i].a,g.edges[i].b].includes(v))
		const labels=node.through.filter(pair=>!pair.includes(incoming)&&!pair.some(i=>onward.includes(i)))
			.flatMap(([a,b])=>edges.get(a).filter(k=>rows.has(k)&&edges.get(b).includes(k)).map(k=>rows.get(k)))
		const row=only([...new Set(labels)])
		if(row===undefined)return
		visits.push(row)
		if(!onward.length)break
		const next=only(onward)
		if(next===undefined||incoming!==undefined&&!node.through.some(t=>t.includes(incoming)&&t.includes(next)))return
		route.push(next)
		v=g.edges[next].a+g.edges[next].b-v
		if(seen.has(v))return
		seen.add(v)
	}
	if(!route.length||route.length!==ids.length)return
	const step=visits[1]-visits[0]
	if(Math.abs(step)!==1||!visits.every((k,i)=>k===visits[0]+step*i))return
	return {route,visits,tip:v}
}
// Follow the local staff normal to the first paper on each side.
// A third face reported at the junction may lie beyond this row arc.
function splitPaper(g,row,faces,d,im){
	const paper=new Map(),pairs=new Map()
	for(const f of faces)for(const [y,l,h] of f.runs)for(let x=l;x<=h;x++)paper.set(y*im.width+x,f.id)
	const scale=Math.max(...d.map(Math.abs))
	if(!scale)return
	function side(p,sign){
		for(let i=0;;i++){
			const x=Math.round(p[0]-sign*i*d[1]/scale),y=Math.round(p[1]+sign*i*d[0]/scale)
			if(x<0||y<0||x>=im.width||y>=im.height)return
			const k=y*im.width+x
			if(!im.v[k])return i?paper.get(k):undefined
		}
	}
	for(const id of row)for(const p of g.edges[id].points.slice(1,-1)){
		const a=side(p,-1),b=side(p,1)
		if(a===undefined||b===undefined||a===b)continue
		const pair=[a,b].sort((a,b)=>a-b)
		pairs.set(pair.join(),pair)
	}
	const boundary=new Map(faces.map(f=>[f.id,f.boundary.edges]))
	const options=[...pairs.values()]
	const contained=(a,b)=>a===b||boundary.get(a).length<boundary.get(b).length&&
		boundary.get(a).every(i=>boundary.get(b).includes(i))
	const pair=only(options.filter(([a,b])=>options.every(([c,d])=>
		contained(a,c)&&contained(b,d)||contained(a,d)&&contained(b,c))))
	if(pair)return {pair,options}
}
function candidates({relations:r,res},motifs,im){
	const g=res.graph,out=[]
	const paths=motifs.notes.filter(n=>n.type==='mass')
	const {edges}=primitives(res)
	for(const s of r.stems){
		if(!s.freePoint||!s.headPoint||s.beams.length||s.beamCount)continue
		const h=r.heads.find(q=>q.id===only(s.heads))
		if(!h?.hollow||only(h.stems)!==s.id||h.staff!==s.staff)continue
		const n=only(paths.filter(n=>s.lineIds.includes(n.line)&&end(g.nodes[n.start],s.freePoint)&&end(g.nodes[n.tip],s.headPoint)))
		if(!n||only(g.nodes[n.start].masses)!==n.head)continue
		const mass=g.masses[n.head]
		if(r.heads.some(t=>t.mass===n.head||t.x===mass.x&&t.y===mass.y))continue
		const u=only(r.unexplained.filter(t=>t.kind==='masă'&&t.id===mass.id))
		if(!u||only(u.touches.stems)!==s.id||u.touches.heads.length||u.touches.beams.length)continue
		const rows=new Map(r.staves.find(t=>t.id===s.staff).rows.flatMap((row,i)=>row.lineIds.map(k=>[k,i])))
		for(const t of r.unexplained){
			if(t.kind!=='trăsătură'||only(t.touches.stems)!==s.id||!t.touches.masses.includes(mass.id)||
				t.touches.heads.length||t.touches.beams.length||!t.lineIds.some(k=>s.lineIds.includes(k)))continue
			const path=traverse(g,n.start,t.edges,rows,edges)
			if(!path||n.edges.some(i=>t.edges.includes(i)))continue
			const row=only(g.nodes[n.start].through.filter(pair=>pair.every(i=>edges.get(i).some(k=>rows.get(k)===path.visits[0]))))
			if(!row)continue
			const faces=g.faces.filter(f=>row.every(i=>f.boundary.edges.includes(i))&&
				f.boundary.edges.includes(n.edges[0])&&f.boundary.edges.includes(path.route[0])&&enclosed(f,im))
			const pair=splitPaper(g,row,faces,r.frame.d,im)
			if(!pair)continue
			const lines=edges.get(path.route[0]).filter(k=>!rows.has(k)&&path.route.every(i=>edges.get(i).includes(k)))
			if(lines.length!==1||[...r.stems,...r.barlines,...r.beams,...r.symbols].some(o=>o.lineIds?.includes(lines[0])))continue
			if(!supported([...n.edges,...path.route].map(i=>g.edges[i]),g.nodes,im))continue
			const tip=g.nodes[path.tip]
			out.push({stem:s.id,head:h.id,mass:n.head,x:mass.x,y:mass.y,edges:n.edges,stroke:t.id,
				line:lines[0],faces:pair.pair,faceOptions:pair.options,row,...path,free:[tip.x,tip.y]})
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.stem===q.stem||p.line===q.line||p.mass===q.mass)))
}
function apply(r,p){
	const s=r.stems.find(s=>s.id===p.stem),h=r.heads.find(h=>h.id===p.head)
	const prior=structuredClone({stem:s,head:h})
	const id=1+Math.max(-1,...r.heads.map(h=>h.id))
	r.heads.push({id,x:p.x,y:p.y,mass:p.mass,staff:s.staff,stems:[s.id],size:[0,0],
		hypothesis:true,duration:null,alternatives:[{fill:'unresolved'}]})
	r.links.headStem.push({stemId:s.id,headId:id,contact:'branch',hypothesis:true})
	h.hypothesis=true
	h.duration=null
	s.hypothesis=true
	s.heads.push(id)
	s.lineIds=[...s.lineIds,p.line]
	s.freePoint=p.free
	if(s.x1===prior.stem.freePoint[0]&&s.y1===prior.stem.freePoint[1]){
		;[s.x1,s.y1]=p.free
	}else{
		;[s.x2,s.y2]=p.free
	}
	for(const k of ['length','vTop','vBottom','u','dir'])delete s[k]
	r.signals.push({kind:'acord-ambiguu',source:'pen-chord',stems:[s.id],heads:[h.id,id],proof:p,prior,
		hypothesis:true,note:'Două ancore pe traseul aceleiași tije. Umplerea noului cap și durata rămân deschise.'})
}
module.exports={candidates,apply,traverse,splitPaper}
