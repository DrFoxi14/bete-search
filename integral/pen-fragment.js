'use strict'
const {primitives}=require('./pen-motifs')
const only=a=>a.length===1?a[0]:undefined
const ends=e=>[e.a,e.b]
function candidates({res,relations:r},im){
	const g=res.graph,{edges}=primitives(res),out=[]
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(row=>row.lineIds)))
	const free=new Set(r.unexplained.filter(u=>u.kind==='masă'&&!u.touches.heads.length&&!u.touches.stems.length&&!u.touches.beams.length&&!u.touches.barlines.length).map(u=>u.id))
	for(const s of r.stems){
		if(s.heads.length||!s.headPoint||!s.freePoint)continue
		for(const line of s.lineIds){
			if(rows.has(line)||r.stems.some(t=>t!==s&&t.lineIds.includes(line))||r.beams.some(b=>b.lineIds.includes(line)))continue
			const parts=g.edges.filter(e=>edges.get(e.id).includes(line))
			const mass=only(g.masses.filter(m=>parts.some(e=>ends(e).every(i=>m.nodes.includes(i)))))
			if(!mass||!free.has(mass.id)||r.heads.some(h=>h.mass===mass.id))continue
			const inner=only(parts.filter(e=>ends(e).every(i=>mass.nodes.includes(i))))
			const outer=only(parts.filter(e=>ends(e).every(i=>!mass.nodes.includes(i))))
			if(!inner||!outer||parts.length!==2)continue
			const shaft=only(g.edges.filter(e=>e!==outer&&ends(e).some(i=>ends(outer).includes(i))&&
				edges.get(e.id).length&&edges.get(e.id).every(k=>k!==line&&!rows.has(k)&&s.lineIds.includes(k))))
			if(!shaft)continue
			const samples=res.lines.find(l=>l.id===line).points.map(p=>p.map(Math.round))
			const inside=([x,y])=>mass.runs.some(([j,a,b])=>j===y&&a<=x&&x<=b)
			if(!samples.some(inside))continue
			const gap=[]
			for(let i=1;i<samples.length;i++){
				const [x,y]=samples[i-1],[u,v]=samples[i]
				const n=Math.max(Math.abs(x-u),Math.abs(y-v))
				for(let j=1;j<n;j++){
					const a=Math.round(x+(u-x)*j/n),b=Math.round(y+(v-y)*j/n)
					if(!im.v[a+im.width*b])gap.push([a,b])
				}
			}
			if(!gap.length)continue
			out.push({stem:s.id,mass:mass.id,x:mass.x,y:mass.y,line,inner:inner.id,outer:outer.id,shaft:shaft.id,gap})
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.stem===q.stem||p.mass===q.mass)))
}
function apply({relations:r},p){
	const s=r.stems.find(t=>t.id===p.stem),prior=structuredClone(s)
	const id=1+Math.max(-1,...r.heads.map(h=>h.id))
	s.heads=[id]
	s.hypothesis=true
	r.heads.push({id,mass:p.mass,x:p.x,y:p.y,staff:s.staff,stems:[s.id],size:[0,0],hypothesis:true,duration:null,alternatives:[{fill:'unresolved'}]})
	r.links.headStem.push({headId:id,stemId:s.id,contact:'gap',hypothesis:true})
	r.signals.push({kind:'ancoră-ambiguă',source:'pen-fragment',proof:p,prior,heads:[id],stems:[s.id],hypothesis:true,
		note:'Fragmente pe aceeași primitivă, cu alb pe traseu. Asocierea și alternativa fără cap rămân deschise.'})
}
module.exports={candidates,apply}
