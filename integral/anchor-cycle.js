'use strict'
const {continuous}=require('./beam-sets')

// Restore raster samples between subpixel vertices only where the
// original image confirms every step. No changes to the underlying graph.
function sampled(e){
	const points=[]
	for(const p of e.points){
		const q=points.at(-1)
		if(q){
			const dx=p[0]-q[0],dy=p[1]-q[1],n=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy)))
			for(let i=1;i<n;i++)points.push([q[0]+dx*i/n,q[1]+dy*i/n])
		}
		points.push(p)
	}
	return {...e,points}
}
function supported(edges,nodes,im){
	return continuous(edges.map(sampled),nodes,im)
}
function cycles(g,edges,free,rows,im){
	const out=[],pairs=new Map()
	for(const e of g.edges){
		if(e.a===e.b)continue
		const key=[Math.min(e.a,e.b),Math.max(e.a,e.b)].join('/')
		if(!pairs.has(key))pairs.set(key,[])
		pairs.get(key).push(e)
	}
	for(const loop of pairs.values()){
		if(loop.length!==2)continue
		const [a,b]=loop
		const both=a.lineIds.filter(i=>free.has(i)&&b.lineIds.includes(i))
		const extra=[...a.lineIds,...b.lineIds].filter(i=>free.has(i)&&!both.includes(i))
		if(extra.length!==1)continue
		const [hook]=extra
		const branches=edges.get(hook).filter(e=>!loop.includes(e))
		const tips=branches.flatMap(e=>[e.a,e.b]).filter(i=>g.nodes[i].degree===1)
		if(tips.length!==1)continue
		const joint=[a.a,a.b].find(v=>branches.some(e=>[e.a,e.b].includes(v)&&[e.a,e.b].includes(tips[0])))
		if(joint===undefined)continue
		const other=joint===a.a?a.b:a.a
		function exits(i,v){
			return edges.get(i).filter(e=>!loop.includes(e)&&(e.a===v||e.b===v))
				.flatMap(e=>e.lineIds.filter(j=>free.has(j)&&j!==i&&!both.includes(j)&&j!==hook))
		}
		const mains=both.filter(i=>exits(i,other).length===1&&!exits(i,joint).length)
		if(mains.length!==1||exits(hook,joint).length!==1)continue
		const [main]=mains,lines=[...exits(main,other),...exits(hook,joint)]
		if(lines[0]===lines[1])continue
		const contacts=edges.get(lines[0]).filter(e=>e.lineIds.includes(lines[1])&&e.lineIds.some(i=>rows.has(i)))
		if(contacts.length!==1)continue
		const row=rows.get(contacts[0].lineIds.find(i=>rows.has(i)))
		const staff=Number(row.split('/')[0]),notes=[]
		for(const line of lines){
			const residual=edges.get(line).filter(e=>!e.lineIds.some(i=>rows.has(i)))
				.flatMap(e=>e.lineIds.filter(i=>free.has(i)&&![main,hook,...lines].includes(i)))
			if(residual.length!==1)break
			const [extension]=residual,pts=free.get(extension).points,xy=pts[pts.length>>1].map(Math.round)
			if(!im.v[xy[1]*im.width+xy[0]])break
			notes.push({line,extension,staff,xy,attached:line===lines[0]?[main]:[main,hook]})
		}
		if(notes.length!==2)continue
		const ids=[main,hook,...lines,...notes.map(n=>n.extension)]
		if(new Set(ids).size!==ids.length||!ids.every(i=>supported(edges.get(i),g.nodes,im)))continue
		out.push({kind:'cycle',notes,staff,beams:[main,hook]})
	}
	return out
}
module.exports={cycles,supported,sampled}
