'use strict'
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const key=p=>p.map(Math.round).join()
function positions(input,im){
	const {relations:r,res}=input,{d,n}=r.frame
	const dot=([x,y],a)=>x*a[0]+y*a[1]
	const U=p=>dot(p,d)
	const ink=p=>{
		const [x,y]=p.map(Math.round)
		return x>=0&&x<im.width&&y>=0&&y<im.height&&im.v[y*im.width+x]
	}
	const masses=new Map()
	for(const m of res.graph.masses){
		const site=[m.x,m.y].join()
		masses.set(site,masses.has(site)?null:m)
	}
	const lines=new Map()
	for(const id of new Set(r.staves.flatMap(s=>s.rows.flatMap(row=>row.lineIds)))){
		const samples=res.lines.find(t=>t.id===id)?.points.filter(ink)||[]
		if(!samples.length)continue
		let left=Infinity,right=-Infinity
		for(const p of samples){
			left=Math.min(left,U(p))
			right=Math.max(right,U(p))
		}
		lines.set(id,{left,right,keys:new Set(samples.map(key))})
	}
	const result=[]
	for(const h of r.heads){
		const staff=r.staves.find(s=>s.id===h.staff)
		const m=masses.get([h.x,h.y].join())
		if(!staff||!m||!m.lobes.length)continue
		const pts=pixels(m)
		if(!pts.length||!pts.every(ink))continue
		let lo=Infinity,hi=-Infinity
		for(const p of pts){
			lo=Math.min(lo,U(p))
			hi=Math.max(hi,U(p))
		}
		const keys=pts.map(key)
		const rows=staff.rows.map((row,i)=>{
			const side=p=>dot(p,n)-row.a-row.b*U(p)
			const ports=[]
			for(const id of row.lineIds){
				const line=lines.get(id)
				if(!line)continue
				if(line.left<lo&&line.right>hi)ports.push({id,contact:keys.some(k=>line.keys.has(k))})
			}
			const above=pts.every(p=>side(p)<0),below=pts.every(p=>side(p)>0)
			const through=m.through.filter(pair=>pair.every(j=>res.graph.edges[j].lineIds.some(id=>row.lineIds.includes(id))))
			const lobes=m.lobes.map(t=>side([t.x,t.y]))
			const split=lobes.some(v=>v<0)&&lobes.some(v=>v>0)
			return {i,above,below,through,ports,split}
		})
		for(const [i,t] of rows.entries()){
			if(!t.above&&!t.below&&t.ports.some(p=>p.contact)){
				result.push({head:h.id,staff:h.staff,mass:m.id,kind:'line',split:t.split,row:i,through:t.through,ports:t.ports})
			}
			const b=rows[i+1]
			if(b&&t.below&&b.above&&[t,b].every(q=>q.ports.length&&q.ports.every(p=>!p.contact))){
				result.push({head:h.id,staff:h.staff,mass:m.id,kind:'space',row:i,ports:[t.ports,b.ports]})
			}
		}
	}
	return result
}

// A rim on a shared row and an inter-row fork are different witnesses.
// Do not use the free end of the shaft to locate a head.
function forkPosition(input,im,staff,note){
	const {res,relations:r}=input,g=res.graph
	const rows=r.staves.find(s=>s.id===staff).rows
	const rim=note.rim.map(i=>g.edges[i])
	const shaft=note.shaft.map(i=>g.edges[i])
	if(!supported([...rim,...shaft],g.nodes,im))return null
	const [a,b]=note.contacts
	if(!b||Math.abs(b.row-a.row)!==1)return null
	if(a.node===note.root){
		if(!rim[0].lineIds.some(id=>rows[a.row].lineIds.includes(id))||rim[1].a!==rim[1].b)return null
		return {kind:'line',row:a.row}
	}
	const i=a.row-(b.row-a.row),row=Math.min(i,a.row)
	if(!rows[i])return null
	const other=rim[0].a+rim[0].b-note.root
	if(!g.edges.some(e=>e!==rim[0]&&(e.a===other||e.b===other)&&e.lineIds.some(id=>rows[i].lineIds.includes(id))))return null
	const {d,n}=r.frame
	const inside=({x,y})=>{
		const u=x*d[0]+y*d[1],v=x*n[0]+y*n[1]
		return rows[row].a+rows[row].b*u<v&&v<rows[row+1].a+rows[row+1].b*u
	}
	if(!inside(g.nodes[note.root])||!inside(g.nodes[rim[1].a+rim[1].b-note.root]))return null
	return {kind:'space',row}
}
module.exports={positions,forkPosition}
