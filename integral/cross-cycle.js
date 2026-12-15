'use strict'
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
function path(es,start,end){
	const reached=new Set([start])
	for(const v of reached)for(const e of es)if(e.a===v||e.b===v)reached.add(e.a===v?e.b:e.a)
	return reached.has(end)
}
// The two beam paths must close through the shafts without using
// the common staff crossing. Each tip must be beyond that crossing.
function cycles({r,g,raw:lines,rows,edges,others},im){
	const vertices=i=>new Set(edges.get(i).flatMap(ends))
	const out=[]
	for(const s of r.stems){
		if(s.heads.length!==1||s.beams.length||s.beamCount||s.lineIds.length!==1||r.beamGroups.some(a=>a.includes(s.id)))continue
		const head=r.heads.find(h=>h.id===s.heads[0])
		if(!head||head.stems.length!==1)continue
		const a=s.lineId
		for(const t of others(a)){
			const joint=edges.get(t).filter(e=>e.lineIds.includes(a)&&e.lineIds.some(i=>rows.get(i)?.startsWith(s.staff+'/')))
			if(joint.length!==1)continue
			const row=joint[0].lineIds.find(i=>rows.has(i))
			const side=i=>edges.get(i).filter(e=>!e.lineIds.includes(row))
			for(const main of others(t).filter(i=>others(a).includes(i))){
				const m=edges.get(main)
				const contacts=i=>m.filter(e=>e.lineIds.includes(i))
				if(contacts(a).length!==1||contacts(t).length!==1||contacts(a)[0]===contacts(t)[0])continue
				const [u,v]=[a,t].map(i=>ends(contacts(i)[0]).find(j=>!ends(contacts(i===a?t:a)[0]).includes(j)))
				if(u===undefined||v===undefined||!path(m,u,v))continue
				for(const second of others(t).filter(k=>k!==main&&!others(a).includes(k))){
					const z=vertices(second)
					const back=[...vertices(a)].filter(j=>z.has(j))
					if(back.length!==1||!z.has(v)||!path(edges.get(second),v,back[0])||!path(side(a),u,back[0]))continue
					const tips=[...vertices(a)].filter(j=>g.nodes[j].degree===1&&g.nodes[j].masses.length===1&&
						path(edges.get(a),u,j)&&!path(side(a),u,j)&&edges.get(a).some(e=>ends(e).includes(j)&&e.lineIds.length===1))
					if(tips.length!==1)continue
					const exits=others(t).filter(k=>k!==main&&k!==second&&edges.get(k).some(e=>e.lineIds.includes(t)&&
						ends(e).every(j=>!path(side(t),v,j)))&&edges.get(k).some(e=>e.lineIds.length===1&&ends(e).some(j=>g.nodes[j].degree===1)))
					if(exits.length!==1||![a,t,main,second,...exits].every(i=>supported(edges.get(i),g.nodes,im)))continue
					const mass=g.masses[g.nodes[tips[0]].masses[0]],pts=lines.get(exits[0]).points
					const xy=pts[pts.length>>1].map(Math.round),known=[Math.round(mass.x),Math.round(mass.y)]
					if(![xy,known].every(([x,y])=>im.v[y*im.width+x]))continue
					out.push({anchor:s.id,staff:s.staff,known,xy,line:t,extension:exits[0],beams:[main,second]})
				}
			}
		}
	}
	const ids=p=>[p.line,p.extension,...p.beams]
	return out.filter(p=>!out.some(q=>p!==q&&(p.anchor===q.anchor||ids(p).some(i=>ids(q).includes(i)))))
}
module.exports={cycles,path}
