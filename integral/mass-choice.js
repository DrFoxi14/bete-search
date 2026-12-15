'use strict'
const contains=(m,h)=>m.runs.some(([y,a,b])=>Math.round(h.y)===y&&a<=Math.round(h.x)&&Math.round(h.x)<=b)

// A common mass with no independent exit is one observation. Retain
// the chord as a live alternative: the graph cannot rule it out.
function choices({r,g,rows},im){
	const out=[]
	for(const s of r.stems){
		if(s.heads.length!==2)continue
		const hs=r.heads.filter(h=>s.heads.includes(h.id))
		if(hs.length!==2||!hs.every(h=>h.split&&h.hollow===false&&h.stems.length===1&&h.stems[0]===s.id&&h.staff===s.staff))continue
		const signals=r.signals.filter(t=>t.heads?.some(i=>s.heads.includes(i)))
		const options=signals.filter(t=>t.kind==='cap-sau-acord'&&t.heads.length===2&&s.heads.every(i=>t.heads.includes(i)))
		if(options.length!==1||!options[0].alternatives?.some(a=>a.reading==='un cap'))continue
		const matches=g.masses.filter(m=>hs.every(h=>contains(m,h)))
		if(matches.length!==1)continue
		const [m]=matches
		if(!contains(m,m)||!im.v[Math.round(m.y)*im.width+Math.round(m.x)])continue
		if(r.heads.some(h=>!hs.includes(h)&&contains(m,h)))continue
		const inside=new Set(g.nodes.filter(n=>n.masses.includes(m.id)).map(n=>n.id))
		const exits=g.edges.filter(e=>inside.has(e.a)!==inside.has(e.b))
		const carriers=exits.filter(e=>e.lineIds.some(i=>s.lineIds.includes(i)))
		if(carriers.some(e=>[e.a,e.b].some(i=>!inside.has(i)&&g.nodes[i].masses.length)))continue
		const sides=exits.filter(e=>!e.lineIds.some(i=>s.lineIds.includes(i)))
		if(!sides.every(e=>e.lineIds.some(i=>rows.has(i))))continue
		const bands=new Set(sides.flatMap(e=>e.lineIds.filter(i=>rows.has(i)).map(i=>rows.get(i))))
		if(bands.size!==1||![...bands][0].startsWith(s.staff+'/'))continue
		const links=r.links.headStem.filter(t=>s.heads.includes(t.headId))
		if(links.length!==2||!hs.every(h=>links.some(t=>t.headId===h.id&&t.stemId===s.id)))continue
		out.push({stem:s.id,mass:m.id,band:[...bands][0],exits:exits.map(e=>e.id),previous:structuredClone({heads:hs,signals,links})})
	}
	return out
}
function apply({r,g},c){
	const s=r.stems.find(t=>t.id===c.stem),m=g.masses[c.mass]
	const old=s.heads,id=1+Math.max(...r.heads.map(h=>h.id))
	const alternatives=c.previous.heads.flatMap(h=>h.alternatives||[])
	const head={id,x:m.x,y:m.y,mass:m.id,staff:s.staff,stems:[s.id],size:[0,0],hollow:false,
		hypothesis:true,alternatives,duration:null}
	const redirect=ids=>[...new Set(ids.map(i=>old.includes(i)?id:i))]
	r.heads=r.heads.filter(h=>!old.includes(h.id))
	r.heads.push(head)
	s.heads=[id]
	r.links.headStem=r.links.headStem.filter(t=>!old.includes(t.headId))
	r.links.headStem.push({stemId:s.id,headId:id,contact:'mass',hypothesis:true})
	for(const t of r.signals)if(t.heads?.some(i=>old.includes(i))){
		t.heads=redirect(t.heads)
		if(t.kind==='cap-sau-acord')t.chord=c.previous.heads.map(h=>({...structuredClone(h),duration:null,hypothesis:true}))
	}
	for(const list of [r.unexplained,r.disagree,r.residual])for(const u of list){
		if(u.touches?.heads?.some(i=>old.includes(i)))u.touches.heads=redirect(u.touches.heads)
	}
	c.head=id
}
module.exports={choices,apply}
