'use strict'
const {continuous}=require('./beam-sets')

function isolated(m,im){
	if(m.nodes.length||m.holes||!m.runs.length)return false
	const pixels=m.runs.flatMap(([y,a,b])=>Array.from({length:b-a+1},(_,i)=>[a+i,y]))
	const keys=new Set(pixels.map(([x,y])=>x+y*im.width))
	if(!continuous([{a:0,b:0,points:pixels}],[{pixels:[]}],im))return false
	for(const k of keys)for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
		const x=k%im.width+dx,j=k+dx+dy*im.width
		if(x>=0&&x<im.width&&im.v[j]&&!keys.has(j))return false
	}
	return true
}

// An ordered chord and the next stem of its group bound an open
// interval. Each occupied staff space must have exactly one witness.
function dots({g,r},im){
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const claimed=new Set(r.signals.flatMap(a=>(a.items||[]).filter(t=>t.kind==='masă').map(t=>t.id)))
	const out=[]
	for(const group of r.beamGroups){
		const stems=group.map(i=>r.stems.find(s=>s.id===i))
		if(stems.length<2||!stems.every(s=>s?.heads.length&&s.staff===stems[0].staff))continue
		const rows=r.staves.flatMap(t=>t.rows)
		const band=p=>rows.filter(l=>V(p)>l.a+l.b*U(p)).length
		const ordered=stems.map(s=>{
			const hs=r.heads.filter(h=>s.heads.includes(h.id))
			return {s,hs,left:Math.min(...hs.map(U)),right:Math.max(...hs.map(U))}
		}).sort((a,b)=>a.left-b.left)
		for(const [i,{s,hs,right}] of ordered.entries()){
			const next=ordered[i+1]
			if(!next||hs.length<2||hs.some(h=>h.stems.length!==1))continue
			if(!s.beams.some(b=>next.s.beams.includes(b)))continue
			if(r.signals.some(a=>a.kind==='punct-ambiguu'&&a.stems.includes(s.id)))continue
			const stop=next.left
			if(right>=stop||r.barlines.some(b=>b.staves.includes(s.staff)&&b.U>=right&&b.U<=stop))continue
			if(r.heads.some(h=>h.staff===s.staff&&!hs.includes(h)&&U(h)>=right&&U(h)<stop))continue
			const bands=hs.map(band)
			if(new Set(bands).size!==hs.length)continue
			const masses=g.masses.filter(m=>U(m)>right&&U(m)<stop&&bands.includes(band(m))&&isolated(m,im))
			if(masses.length!==hs.length||new Set(masses.map(band)).size!==hs.length)continue
			if(masses.some(m=>claimed.has(m.id)||!r.unexplained.some(t=>t.kind==='masă'&&t.id===m.id)||
				r.heads.some(h=>h.x===m.x&&h.y===m.y)))continue
			const links=hs.map(h=>({head:h.id,mass:masses.find(m=>band(m)===band(h)).id,band:band(h)}))
			out.push({stem:s.id,next:next.s.id,staff:s.staff,links})
		}
	}
	return out.filter(c=>!out.some(t=>t!==c&&t.links.some(a=>c.links.some(b=>a.mass===b.mass||a.head===b.head))))
}
module.exports={dots,isolated}
