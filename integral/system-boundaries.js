'use strict'
const {evidence,chain}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const {sampled}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const unique=a=>[...new Set(a)]
function hooks(ctx,im){
	const {g,r,raw,rows,free}=ctx,{ink,incident,valid}=evidence(ctx,im)
	const key=([x,y])=>Math.round(x)+im.width*Math.round(y)
	const raster=new Map()
	function pixels(i){
		if(!raster.has(i))raster.set(i,sampled(raw.get(i)).points.map(key))
		return raster.get(i)
	}
	const out=[]
	for(const [line] of raw){
		if(rows.has(line))continue
		const claims=r.beams.filter(b=>b.lineIds.includes(line))
		const shafts=r.stems.filter(s=>s.lineIds.includes(line))
		if(r.signals.some(t=>t.reservedLines?.includes(line)))continue
		if(!free(line)){
			if(claims.length+shafts.length!==1)continue
			if(claims.length&&claims[0].lineIds.length===1)continue
			if(shafts.length&&(shafts[0].beams.length||shafts[0].lineIds.length!==1))continue
		}
		if([...r.barlines,...r.symbols].some(t=>t.lineIds?.includes(line)))continue
		const es=ink(line),sites=unique(es.flatMap(ends))
		const labels=v=>unique(incident[v].flatMap(e=>e.lineIds.map(i=>rows.get(i)).filter(Boolean)))
		const contacts=new Set(sites.flatMap(labels))
		const full=r.staves.filter(s=>contacts.has(s.id+'/0')&&contacts.has(s.id+'/'+(s.rows.length-1)))
		if(full.length<2)continue
		const systems=r.systems.filter(s=>s.staves.some(i=>full.some(t=>t.id===i)))
		if(systems.length!==1)continue
		const staff=systems[0].staves.map(id=>r.staves.find(t=>t.id===id))
		const rails=staff.flatMap(s=>s.rows.map((row,i)=>({name:s.id+'/'+i,staff:s.id,lines:row.lineIds})))
		const proof={line,system:systems[0].id,claims:claims.map(b=>b.id),shafts:shafts.map(s=>s.id),edges:es.map(e=>e.id).sort((a,b)=>a-b)}
		// A candidate shaft can turn through a junction. Its complete
		// route must meet distinct row witnesses in system order.
		if(shafts.length){
			const [s]=shafts
			const tips=[s.headPoint,s.freePoint].map(pt=>sites.filter(v=>pt&&g.nodes[v].x===pt[0]&&g.nodes[v].y===pt[1]))
			if(tips.every(a=>a.length===1)){
				const path=singlePath(es.map(e=>({ends:ends(e),e})),...tips.flat())
				if(path&&valid(path.route.map(a=>a.e))){
					const names=rails.map(t=>t.name)
					const paths=[path.vertices,[...path.vertices].reverse()].filter(vs=>{
						if(!labels(vs[0]).includes(names[0])||!labels(vs.at(-1)).includes(names.at(-1)))return false
						let j=1
						for(const v of vs.slice(1,-1))if(j<names.length-1&&labels(v).includes(names[j]))j++
						return j===names.length-1
					})
					if(paths.length===1){
						out.push({...proof,mode:'shaft-route',staves:staff.map(t=>t.id),marks:names,
							edges:path.route.map(a=>a.e.id).sort((a,b)=>a-b),sites:paths[0]})
						continue
					}
				}
			}
		}
		// Skeleton route crossing the exterior rows of adjacent staves.
		const path=chain(es)
		if(path&&free(line)&&valid(es)){
			const names=staff.filter(t=>full.includes(t)).flatMap(t=>[t.id+'/0',t.id+'/'+(t.rows.length-1)])
			const seq=path.map(labels).filter(a=>a.some(k=>names.includes(k)))
			const marks=seq.flatMap(a=>a.filter(k=>names.includes(k)))
			const order=staff.filter(t=>full.includes(t)).map(t=>staff.indexOf(t))
			if(order.at(-1)-order[0]+1===order.length&&seq.length===names.length&&
				(marks.join()===names.join()||marks.reverse().join()===names.join())){
				out.push({...proof,staves:order.map(i=>staff[i].id),mode:'junctions',marks:names})
				continue
			}
		}
		// The extracted trace may cross several disconnected skeleton pieces.
		// Require one uninterrupted foreground run across the whole system.
		const trace=pixels(line),start=trace.findIndex(k=>im.v[k]),end=trace.findLastIndex(k=>im.v[k])
		if(start<0||trace.slice(start,end+1).some(k=>!im.v[k]))continue
		const touch=new Map()
		for(const [j,row] of rails.entries())for(const i of row.lines)for(const k of pixels(i)){
			if(!im.v[k])continue
			if(!touch.has(k))touch.set(k,new Set())
			touch.get(k).add(j)
		}
		const marks=[]
		for(const k of trace.slice(start,end+1)){
			const near=new Set()
			for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
				if(k%im.width+dx<0||k%im.width+dx>=im.width)continue
				for(const j of touch.get(k+dx+dy*im.width)||[])near.add(j)
			}
			if(near.size>1){marks.length=0;break}
			if(near.size&&marks.at(-1)!==[...near][0])marks.push([...near][0])
		}
		if(!marks.length)continue
		const backwards=marks[0]>marks.at(-1)
		if(backwards)marks.reverse()
		// An endpoint can also be witnessed by a supported edge from
		// the same foreground run to a separate branch of the outer row.
		const extensions=[]
		for(const j of [0,rails.length-1]){
			if(marks.includes(j))continue
			const k=trace[(j===0)!==backwards?start:end],nearTip=new Set()
			for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
				if(k%im.width+dx>=0&&k%im.width+dx<im.width)nearTip.add(k+dx+dy*im.width)
			}
			const joins=[]
			for(const e of es){
				if(!sampled(e).points.some(p=>nearTip.has(key(p)))||!valid([e]))continue
				for(const v of ends(e)){
					const branches=incident[v].filter(t=>!es.includes(t)&&t.lineIds.some(i=>rails[j].lines.includes(i))&&valid([t]))
					if(branches.length)joins.push({row:rails[j].name,edge:e.id,site:v,branches:branches.map(t=>t.id).sort((a,b)=>a-b)})
				}
			}
			if(joins.length!==1)continue
			extensions.push(joins[0])
			if(j===0)marks.unshift(j)
			else marks.push(j)
		}
		if(marks[0]!==0||marks.at(-1)!==rails.length-1||marks.some((j,i)=>i&&j<=marks[i-1]))continue
		if(staff.some(t=>!marks.some(i=>rails[i].staff===t.id)))continue
		out.push({...proof,mode:'raster',extensions,staves:staff.map(t=>t.id),marks:marks.map(i=>rails[i].name)})
	}
	return out.filter(p=>!out.some(q=>q!==p&&p.edges.some(i=>q.edges.includes(i)))).sort((a,b)=>a.line-b.line)
}
module.exports={hooks}
