'use strict'
const {evidence,chain}=require('./beam-lanes')
const sorted=a=>[...a].sort((a,b)=>a-b)
const inside=(m,h)=>m.runs.some(([y,a,b])=>Math.round(h.y)===y&&a<=Math.round(h.x)&&Math.round(h.x)<=b)
const at=(n,[x,y])=>n.x===x&&n.y===y
// Negative witness on the unmodified page, including every staff pixel.
function separate({width:w,height,v},mass,point){
	const key=(x,y)=>Math.round(x)+w*Math.round(y)
	const [y,x]=mass.runs[0],goal=key(...point),start=key(x,y)
	if(!v[start]||!v[goal])return false
	const seen=new Set([start])
	for(const k of seen){
		if(k===goal)return false
		for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
			const i=k%w+dx,j=k+dx+dy*w
			if(i>=0&&i<w&&j>=0&&j<w*height&&v[j])seen.add(j)
		}
	}
	return mass.runs.every(([y,a,b])=>{
		for(let x=a;x<=b;x++)if(!seen.has(key(x,y)))return false
		return true
	})
}
function owners(ctx,im){
	const {g,r,rows}=ctx,{byId,ink,valid}=evidence(ctx,im),out=[]
	for(const s of r.stems){
		if(s.heads.length!==2||!s.headPoint||!s.freePoint||s.beams.length||s.beamCount)continue
		const hs=r.heads.filter(h=>s.heads.includes(h.id))
		if(hs.length!==2||hs.some(h=>h.staff!==s.staff||h.stems.length!==1||h.stems[0]!==s.id))continue
		const links=r.links.headStem.filter(t=>t.stemId===s.id||s.heads.includes(t.headId))
		if(links.length!==hs.length||hs.some(h=>!links.some(t=>t.headId===h.id&&t.stemId===s.id)))continue
		const shaft=[...new Set(s.lineIds.flatMap(ink))],path=chain(shaft)
		if(!path||!valid(shaft))continue
		const tips=[path[0],path.at(-1)]
		const v=tips.find(i=>at(g.nodes[i],s.freePoint))
		if(v==null||!tips.some(i=>i!==v&&at(g.nodes[i],s.headPoint)))continue
		const ms=hs.map(h=>g.masses.filter(m=>inside(m,h)))
		if(ms.some(a=>a.length!==1)||ms[0][0]===ms[1][0])continue
		for(const [i,h] of hs.entries()){
			const [m]=ms[i],[other]=ms[1-i]
			if(!separate(im,other,s.headPoint))continue
			const routes=[]
			for(const pair of m.through){
				const es=pair.map(id=>byId.get(id)),route=chain(es)
				if(!route||![route[0],route.at(-1)].includes(v)||!route.some(j=>m.nodes.includes(j)))continue
				if(es.some(e=>shaft.includes(e)))continue
				const carriers=es[0].lineIds.filter(k=>!rows.has(k)&&es.every(e=>ink(k).includes(e)))
				if(!carriers.length)continue
				const runs=m.runs.map(([y,x,z])=>({a:v,b:v,points:[[x,y],[z,y]]}))
				if(valid([...shaft,...es,...runs]))routes.push({edges:sorted(pair),lines:sorted(carriers)})
			}
			if(routes.length!==1)continue
			out.push({stem:s.id,direct:h.id,detached:hs[1-i].id,mass:m.id,island:other.id,shaft:sorted(shaft.map(e=>e.id)),route:routes[0]})
		}
	}
	return out.sort((a,b)=>a.stem-b.stem)
}
module.exports={owners}
