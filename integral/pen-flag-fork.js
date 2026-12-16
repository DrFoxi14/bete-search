'use strict'
const {primitives}=require('./pen-motifs')
const {supported,sampled}=require('./anchor-cycle')
// A face's incident edges may include dangling strokes. Test separation
// by just the cycle, with four-connected paper and eight-connected ink.
function separates(path,g,im,inside){
	const wall=new Set(),w=im.width
	let l=w,r=0,t=im.height,b=0
	for(const e of path)for(const p of [...sampled(e).points,...g.nodes[e.a].pixels,...g.nodes[e.b].pixels]){
		const [x,y]=p.map(Math.round)
		wall.add(y*w+x)
		l=Math.min(l,x)
		r=Math.max(r,x)
		t=Math.min(t,y)
		b=Math.max(b,y)
	}
	const outside=new Set()
	for(let x=l;x<=r;x++)for(let y=t;y<=b;y++){
		if((x===l||x===r||y===t||y===b)&&!wall.has(y*w+x))outside.add(y*w+x)
	}
	for(const k of outside){
		const x=k%w,y=Math.floor(k/w)
		for(const j of [x>l?k-1:k,x<r?k+1:k,y>t?k-w:k,y<b?k+w:k])if(!wall.has(j))outside.add(j)
	}
	if(inside&&!inside.pixels.every(([x,y])=>x>l&&x<r&&y>t&&y<b&&!outside.has(y*w+x)&&!wall.has(y*w+x)))return
	for(let x=l;x<=r;x++)for(let y=t;y<=b;y++){
		const k=y*w+x
		if(!im.v[k]&&!outside.has(k))return [x,y]
	}
}
const only=a=>a.length===1?a[0]:undefined
const end=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res)
	const rows=new Map(),items=new Map(),owners=new Map()
	for(const t of r.staves)for(const row of t.rows)for(const k of row.lineIds)rows.set(k,t.id)
	const seen=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	for(const s of r.stems)for(const i of s.lineIds){
		if(!owners.has(i))owners.set(i,[])
		owners.get(i).push(s)
	}
	for(const u of r.unexplained){
		if(u.kind!=='trăsătură'||seen.has(u.id)||u.class||u.assignedStem!=null||
			u.touches.heads.length||u.touches.beams.length||u.touches.barlines.length||u.touches.masses.length)continue
		for(const i of u.edges){
			if(!items.has(i))items.set(i,[])
			items.get(i).push(u)
		}
	}
	function rowPair(v,k){
		return only(g.nodes[v].through.filter(pair=>pair.every(i=>edges.get(i).includes(k))))
	}
	const out=[]
	for(const bridge of g.edges){
		const i=bridge.id,row=only(edges.get(i).filter(k=>rows.has(k)))
		if(row===undefined||bridge.a===bridge.b)continue
		for(const a of [bridge.a,bridge.b]){
			const b=end(bridge,a)
			for(const shaft of at.get(a)){
				const v=end(shaft,a)
				if(new Set([a,b,v]).size!==3||[a,b,v].some(j=>g.nodes[j].masses.length))continue
				const branch=only(at.get(v).filter(e=>end(e,v)===b&&items.has(e.id)))
				if(!branch)continue
				const cell=[i,shaft.id,branch.id]
				const s=only([...new Set(edges.get(shaft.id).flatMap(k=>owners.get(k)||[]))])
				const u=only(items.get(branch.id)||[])
				if(!s||!u||s.staff!==rows.get(row)||s.heads.length!==1||s.beams.length||u.touches.stems.some(j=>j!==s.id)||
					r.signals.some(t=>t.kind==='steag-ambiguu'&&t.stems.includes(s.id)))continue
				const ra=rowPair(a,row),rb=rowPair(b,row)
				if(!ra?.includes(i)||!rb?.includes(i))continue
				const incoming=only(at.get(a).filter(e=>e!==shaft&&!ra.includes(e.id)&&edges.get(e.id).some(k=>s.lineIds.includes(k))))
				if(!incoming)continue
				const stemPair=g.nodes[a].through.some(p=>p.includes(incoming.id)&&p.includes(shaft.id))
				const exit=only(at.get(b).filter(e=>e!==branch&&!rb.includes(e.id)&&u.edges.includes(e.id)))
				if(!stemPair&&!exit)continue
				if(u.edges.length!==(exit?2:1)||exit&&g.nodes[end(exit,b)].degree!==1)continue
				const rest=at.get(v).filter(e=>e!==shaft&&e!==branch)
				const leaf=only(rest.filter(e=>g.nodes[end(e,v)].degree===1&&!g.nodes[end(e,v)].masses.length))
				if(!leaf)continue
				const tip=end(leaf,v)
				if(s.freePoint&&![tip,v].some(j=>g.nodes[j].x===s.freePoint[0]&&g.nodes[j].y===s.freePoint[1]))continue
				const extra=rest.filter(e=>e!==leaf)
				if(extra.length){
					if(extra.length!==2||!g.nodes[v].through.some(p=>extra.every(e=>p.includes(e.id)))||
						!edges.get(extra[0].id).some(k=>rows.get(k)===s.staff&&k!==row&&edges.get(extra[1].id).includes(k)))continue
				}else if(!g.nodes[v].through.some(p=>p.includes(shaft.id)&&p.includes(leaf.id)))continue
				const proof=[incoming,shaft,leaf,bridge,branch,...extra,...(exit?[exit]:[])]
				if(!supported(proof,g.nodes,im))continue
				const paper=separates([bridge,shaft,branch],g,im)
				if(!paper)continue
				out.push({paper,stem:s.id,head:s.heads[0],joint:v,tip,row,cell,edges:u.edges,proof:proof.map(e=>e.id),items:[{kind:u.kind,id:u.id}]})
			}
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.stem===q.stem||p.edges.some(i=>q.edges.includes(i)))))
}
function apply(input,p){
	require('./pen-flag-return').apply(input,p)
	input.relations.signals.at(-1).source='pen-flag-fork'
}
module.exports={candidates,apply,separates}
