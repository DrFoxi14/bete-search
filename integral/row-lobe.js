'use strict'
const {evidence}=require('./beam-lanes')
const {portSupport}=require('./ink-ports')
const {sampled}=require('./anchor-cycle')
// A cut through the outer contour must separate two projections of
// the same core. Sweep all levels in the staff frame, keeping the raster.
function split(m,h,lobe,right,U,V,im){
	const sign=Math.sign(V(lobe)-V(right))
	const height=p=>sign*(V(p)-V(lobe))
	const points=[]
	for(const [y,a,b] of m.runs)for(let x=a;x<=b;x++){
		const p={x,y}
		if(height(p)>0)points.push(p)
	}
	for(const z of new Set(points.map(height).sort((a,b)=>a-b))){
		const open=new Map(points.filter(p=>height(p)>=z).map(p=>[p.x+im.width*p.y,p]))
		const parts=[]
		for(const [key] of open){
			const todo=new Set([key]),part=[]
			for(const k of todo){
				const p=open.get(k)
				open.delete(k)
				part.push(p)
				for(let x=p.x-1;x<=p.x+1;x++)for(let y=p.y-1;y<=p.y+1;y++){
					const i=x+y*im.width
					if(x>=0&&x<im.width&&open.has(i))todo.add(i)
				}
			}
			part.sort((a,b)=>U(a)-U(b))
			parts.push([part[0],part.at(-1)])
		}
		if(parts.length!==2)continue
		const [a,b]=parts.sort((i,j)=>U(i[0])-U(j[0]))
		if(!(U(a[0])<=U(h)&&U(h)<=U(a[1])&&U(a[1])<U(b[0])&&U(b[0])<=U(lobe)&&U(lobe)<=U(b[1])))continue
		const ray=sampled({points:[a[1],b[0]].map(p=>[p.x,p.y])}).points
		if(ray.some(([x,y])=>!im.v[Math.round(y)*im.width+Math.round(x)]))return true
	}
	return false
}
function lobes(ctx,im){
	const {g,r,rows}=ctx,{incident,valid}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const out=[]
	let support
	for(const m of g.masses){
		if(m.holes||!m.saddles.length)continue
		const hs=r.heads.filter(h=>m.runs.some(([y,a,b])=>Math.round(h.y)===y&&a<=Math.round(h.x)&&b>=Math.round(h.x)))
		if(hs.length!==1)continue
		const [h]=hs
		if(h.stems.length!==1||h.hollow)continue
		const s=r.stems.find(t=>t.id===h.stems[0])
		if(!s||s.heads.length!==1||!s.heads.includes(h.id)||!s.beams.length||s.staff!==h.staff)continue
		if(r.signals.some(t=>t.kind.startsWith('punct')&&(t.stems?.includes(s.id)||t.heads?.includes(h.id))))continue
		if(r.symbols.some(t=>t.mass===m.id||t.masses?.includes(m.id))||r.signals.some(t=>t.items?.some(i=>i.kind==='masă'&&i.id===m.id)))continue
		const ports=m.nodes.flatMap(v=>incident[v].map(e=>({v,e,labels:e.lineIds.map(i=>rows.get(i)).filter(Boolean)})))
		const rails=ports.filter(p=>p.labels.length).sort((a,b)=>U(g.nodes[a.v])-U(g.nodes[b.v]))
		const stems=ports.filter(p=>!p.labels.length)
		if(rails.length!==2||stems.length!==1||!stems[0].e.lineIds.some(i=>s.lineIds.includes(i)))continue
		const labels=new Set(rails.flatMap(t=>t.labels))
		if(labels.size!==1||![...labels][0].startsWith(h.staff+'/'))continue
		const [left,right]=rails.map(t=>g.nodes[t.v]),base=g.nodes[stems[0].v]
		if(!(U(left)<U(h)&&U(h)<U(right))||!ports.every(t=>valid([t.e])))continue
		const beyond=m.lobes.filter(l=>U(l)>U(right))
		if(beyond.length!==1)continue
		const [lobe]=beyond,i=m.lobes.indexOf(lobe)
		const links=m.saddles.filter(t=>t.a===i||t.b===i)
		if(links.length!==1||U(links[0])<=U(h))continue
		if((V(lobe)-V(right))*(V(base)-V(right))>=0)continue
		if(!split(m,h,lobe,right,U,V,im))continue
		const ray=sampled({points:[[right.x,right.y],[lobe.x,lobe.y]]}).points
		const bits=ray.map(([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]?'1':'0').join('')
		if(!/^1+0+1+$/.test(bits))continue
		if(r.heads.some(q=>q!==h&&q.staff===h.staff&&U(q)>=U(h)&&U(q)<=U(lobe))||
			r.barlines.some(b=>b.staves.includes(h.staff)&&b.U>=U(h)&&b.U<=U(lobe)))continue
		support??=portSupport(g,im)
		if(!support(m))continue
		out.push({head:h.id,stem:s.id,mass:m.id,lobe:i,ports:rails.map(t=>t.v),edges:ports.map(t=>t.e.id).sort((a,b)=>a-b)})
	}
	return out.sort((a,b)=>a.head-b.head)
}
module.exports={lobes}
