'use strict'
const {cycle}=require('./accidental-cycle')
const {evidence}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
function branches(ctx,im){
	const {g,r,rows}=ctx,{byId,incident,valid,ink}=evidence(ctx,im),out=[]
	const [nx,ny]=r.frame.n
	const order=v=>{
		const p=v<0?g.masses[-1-v]:g.nodes[v]
		return nx*p.x+ny*p.y
	}
	for(const z of r.symbols){
		if(z.kind!=='becar-sau-diez')continue
		const es=z.edges.map(i=>byId.get(i)),vs=sorted(es.flatMap(ends))
		if(vs.some(v=>g.nodes[v].masses.length>1||incident[v].some(e=>!es.includes(e)&&!e.lineIds.some(i=>rows.has(i)))))continue
		const masses=sorted(vs.flatMap(v=>g.nodes[v].masses))
		const key=v=>g.nodes[v].masses.length?-1-g.nodes[v].masses[0]:v
		// Contract only a connected patch that actually joins its ports.
		const patches=masses.map(i=>{
			const ports=vs.filter(v=>key(v)===-1-i)
			return [...es.filter(e=>ends(e).every(v=>ports.includes(v))),...g.masses[i].runs.map(([y,x,z])=>({a:ports[0],b:ports[0],points:[[x,y],[z,y]]})),
				...ports.map(v=>({a:v,b:v,points:[]}))]
		})
		if(patches.some(p=>!valid(p))||!valid([...es,...patches.flat()]))continue
		const graph=es.map(e=>({a:key(e.a),b:key(e.b),e})).filter(t=>t.a!==t.b)
		const c=cycle(graph)
		if(!c||c.tips.some(v=>v<0))continue
		const rim=sorted(c.rim.flatMap(ends))
		if(rim.length!==c.rim.length)continue
		const upper=c.tips.filter(v=>rim.every(w=>order(v)<order(w)))
		const lower=c.tips.filter(v=>rim.every(w=>order(v)>order(w)))
		const lines=v=>{
			const {e}=c.arms.find(t=>ends(t).includes(v))
			return e.lineIds.filter(i=>!rows.has(i)&&ink(i).includes(e))
		}
		const spans=[]
		for(const a of upper)for(const b of lower)for(const line of sorted(lines(a))){
			if(lines(b).includes(line))spans.push({a,b,line})
		}
		// A side branch inside the rim's order interval stays in the proof.
		// Require uninterrupted stroke witnesses from both tips onto the rim.
		const witnesses=[]
		if(c.roots.length===2&&upper.length===1&&lower.length===1&&!spans.length){
			for(const tip of [...upper,...lower])for(const line of sorted(lines(tip))){
				const reach=new Set([tip])
				for(const v of reach)for(const t of c.arms){
					if(ends(t).includes(v)&&ink(line).includes(t.e))for(const w of ends(t))reach.add(w)
				}
				for(const root of c.roots)if(reach.has(root)&&c.rim.some(t=>ends(t).includes(root)&&ink(line).includes(t.e))){
					witnesses.push({tip,line,root})
				}
			}
		}
		const paired=witnesses.some(a=>witnesses.some(b=>a.tip!==b.tip&&a.root!==b.root&&a.line!==b.line))
		const natural=c.roots.length===2&&upper.length===1&&lower.length===1&&!spans.length&&(c.tips.length===2||paired)
		const sharp=spans.some(p=>spans.some(q=>p.a!==q.a&&p.b!==q.b&&p.line!==q.line))
		if(!natural&&!sharp)continue
		out.push({symbol:z.id,kind:natural?'becar':'diez',masses,rim:sorted(c.rim.map(t=>t.e.id)),roots:c.roots,tips:c.tips,upper,lower,spans,witnesses})
	}
	return out.sort((a,b)=>a.symbol-b.symbol)
}
module.exports={branches}
