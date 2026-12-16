'use strict'
const {evidence}=require('./beam-lanes')
const {sampled}=require('./anchor-cycle')
const {continuous}=require('./beam-sets')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a

// A free branch off an uninterrupted row. The same row reaches the
// head junction, where a separate ink path leads back to the shaft.
function tips(ctx,im){
	const {g,r,rows}=ctx,{incident,byId,ink}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const out=[]
	for(const u of r.unexplained){
		if(u.kind!=='trăsătură'||u.class||u.edges.length!==1||!u.touches.rows.length)continue
		if(['heads','stems','barlines','beams','masses'].some(k=>u.touches[k].length))continue
		const tip=byId.get(u.edges[0])
		if(!tip||tip.a===tip.b||ends(tip).some(i=>g.nodes[i].masses.length))continue
		if(r.symbols.some(q=>q.edges?.includes(tip.id)||q.strokes?.includes(u.id))||
			r.signals.some(q=>q.items?.some(i=>i.kind===u.kind&&i.id===u.id)))continue
		const joint=ends(tip).find(i=>incident[i].length===3)
		if(joint==null||incident[other(tip,joint)].length!==1)continue
		const [left,right]=incident[joint].filter(e=>e!==tip).sort((a,b)=>U(g.nodes[other(a,joint)])-U(g.nodes[other(b,joint)]))
		const site=other(left,joint),end=other(right,joint)
		if(!(U(g.nodes[site])<U(g.nodes[joint])&&U(g.nodes[joint])<U(g.nodes[end])))continue
		const common=left.lineIds.filter(i=>rows.has(i)&&ink(i).includes(left)&&ink(i).includes(right))
		if(common.length!==1||incident[site].length!==3)continue
		const [staff,row]=rows.get(common[0]).split('/').map(Number)
		const lines=r.staves.find(t=>t.id===staff).rows
		const adjacent=p=>[row,row+1].includes(lines.filter(l=>V(p)>l.a+l.b*U(p)).length)
		if(!adjacent(g.nodes[other(tip,joint)]))continue
		const heads=r.heads.filter(h=>h.staff===staff&&adjacent(h)).sort((a,b)=>U(a)-U(b))
		const before=heads.filter(h=>U(h)<U(g.nodes[joint])),h=before.at(-1),next=heads[before.length]
		if(!h||!next||h.stems.length!==1||next.stems.length!==1||!tip.points.every(([x,y])=>U(h)<U({x,y})&&U({x,y})<U(next)))continue
		if(heads.some(a=>a!==h&&U(a)===U(h)||a!==next&&U(a)===U(next)))continue
		const [s,t]=[h,next].map(a=>r.stems.find(v=>v.id===a.stems[0]&&v.heads.length===1&&v.heads[0]===a.id&&
			v.staff===staff&&r.links.headStem.some(q=>q.headId===a.id&&q.stemId===v.id)))
		if(!s||!t||!r.beamGroups.some(a=>a.length===2&&a.includes(s.id)&&a.includes(t.id)))continue
		const beams=r.beams.filter(b=>[s,t].every(v=>b.stems.includes(v.id)&&v.beams.includes(b.id)&&
			r.links.beamStem.some(q=>q.beamId===b.id&&q.stemId===v.id)))
		if(!beams.length||r.barlines.some(b=>b.staves.includes(staff)&&U(h)<=b.U&&b.U<=U(next)))continue
		if(r.signals.some(q=>q.kind==='punct-ambiguu'&&(q.heads?.includes(h.id)||q.stems?.includes(s.id))))continue
		const arms=incident[site].filter(e=>e!==left)
		const carriers=left.lineIds.filter(i=>!rows.has(i)&&[left,...arms].every(e=>ink(i).includes(e)))
		if(carriers.length!==1)continue
		const paths=[]
		for(const arm of arms){
			const path=[arm]
			let v=other(arm,site)
			while(incident[v].length===2&&!g.nodes[v].masses.length){
				const e=incident[v].find(q=>!path.includes(q))
				if(!e)break
				path.push(e)
				v=other(e,v)
				if(s.lineIds.some(i=>ink(i).includes(e)))break
			}
			if(s.lineIds.some(i=>ink(i).includes(path.at(-1))))paths.push(path)
		}
		if(paths.length!==1)continue
		const [path]=paths,back=arms.find(e=>e!==path[0])
		if(!(U(g.nodes[other(back,site)])<U(h)&&U(h)<U(g.nodes[site])))continue
		const edges=[tip,left,right,back,...path]
		if(new Set(edges).size!==edges.length||!continuous(edges.map(sampled),g.nodes,im))continue
		out.push({head:h.id,stem:s.id,next:next.id,nextStem:t.id,staff,row,joint,site,stroke:u.id,
			tip:tip.id,edges:edges.map(e=>e.id),beams:beams.map(b=>b.id).sort((a,b)=>a-b)})
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.head===q.head||p.tip===q.tip))).sort((a,b)=>a.head-b.head)
}
module.exports={tips}
