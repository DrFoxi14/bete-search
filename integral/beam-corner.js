'use strict'
const {evidence,chain}=require('./beam-lanes')
const {sampled}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a+e.b-v
const sorted=a=>a.sort((a,b)=>a-b)
function hooks(ctx,im){
	const {r,g,free,rows,isolated}=ctx,{byId,incident,strokes,ink,valid}=evidence(ctx,im)
	const out=[]
	const tips=new Map()
	for(const s of r.stems){
		if(!s.freePoint)continue
		const vertices=new Set(s.lineIds.flatMap(ink).flatMap(ends))
		for(const v of vertices){
			const n=g.nodes[v]
			if(n.x!==s.freePoint[0]||n.y!==s.freePoint[1])continue
			if(!tips.has(v))tips.set(v,[])
			tips.get(v).push(s)
		}
	}
	const flags=r.unexplained.filter(u=>u.kind==='trăsătură'&&u.edges?.length&&r.signals.some(t=>
		t.kind==='steag-ambiguu'&&t.items?.some(q=>q.kind===u.kind&&q.id===u.id)))
	const xy=v=>[g.nodes[v].x,g.nodes[v].y]
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const V=([x,y])=>x*r.frame.n[0]+y*r.frame.n[1]
	const between=(x,a,b)=>(x-a)*(x-b)<0
	for(const u of [...strokes,...flags]){
		if(u.class||u.assignedStem!=null)continue
		const es=u.edges.map(i=>byId.get(i)),path=chain(es)
		if(!path||path.some(v=>g.nodes[v].masses.length))continue
		const lines=es[0].lineIds.filter(i=>free(i)&&es.every(e=>e.lineIds.includes(i))&&ink(i).length===es.length)
		if(lines.length!==1||r.symbols.some(t=>t.lineIds?.includes(lines[0])||t.edges?.some(i=>u.edges.includes(i))))continue
		const attached=path.filter(v=>tips.has(v))
		if(attached.length!==1||tips.get(attached[0]).length!==1)continue
		const [joint]=attached,[a]=tips.get(joint)
		if(path.at(-1)===joint)path.reverse()
		if(path[0]!==joint||!isolated.includes(a)||!a.heads.length||a.lineIds.length!==1)continue
		const shaft=incident[joint].filter(e=>!es.includes(e))
		if(shaft.length!==1||!shaft[0].lineIds.includes(a.lineId)||!valid(shaft))continue
		const end=path.at(-1),peer=path.at(-2)
		const last=es.find(e=>ends(e).includes(end))
		if(flags.includes(u)){
			const claims=r.signals.filter(t=>t.items?.some(q=>q.kind===u.kind&&q.id===u.id))
			if(claims.length!==1||claims[0].stems?.length!==1||claims[0].stems[0]!==a.id)continue
			if(incident[end].length!==1||!valid(es))continue
			const inside=r.stems.filter(s=>s.staff===a.staff&&s.freePoint&&between(U(s.freePoint),U(xy(end)),U(xy(joint))))
			if(inside.length!==2||inside.some(s=>!isolated.includes(s)||!s.heads.length||s.lineIds.length!==1))continue
			const terminal=inside.filter(s=>between(U(s.freePoint),U(xy(peer)),U(xy(end))))
			if(terminal.length!==1)continue
			const [c]=terminal,b=inside.find(s=>s!==c)
			const members=sorted([a.id,b.id,c.id])
			if(!r.signals.some(t=>t.kind==='punte-deschisă'&&members.every(i=>t.stems.includes(i))))continue
			if(![a,b,c].every(s=>s.headPoint&&Math.sign(V(s.freePoint)-V(s.headPoint))===Math.sign(V(a.freePoint)-V(a.headPoint))))continue
			const site=s=>[...tips].find(([,ss])=>ss.length===1&&ss[0]===s)?.[0]
			const tip=site(b),leaf=site(c)
			if(tip==null||leaf==null||incident[leaf].length!==1||!valid(incident[leaf]))continue
			const joins=incident[tip].filter(e=>path.slice(1,-1).includes(other(e,tip))&&e.lineIds.includes(b.lineId)&&e.lineIds.includes(lines[0]))
			if(joins.length!==1||!valid(joins))continue
			const rail=joins[0].lineIds.filter(i=>rows.get(i)?.startsWith(a.staff+'/')&&es.some(e=>e.lineIds.includes(i)))
			if(rail.length!==1)continue
			const ray=sampled({points:[xy(end),xy(leaf)]}).points.map(([x,y])=>!!im.v[Math.round(x)+im.width*Math.round(y)])
			if(!ray[0]||!ray.at(-1)||ray.every(Boolean)||ray.slice(ray.indexOf(false),ray.lastIndexOf(false)+1).some(Boolean))continue
			out.push({line:lines[0],members,joint,tip,row:rows.get(rail[0]),record:u.id,detached:c.id,leaf,end,
				edges:sorted([...u.edges]),arms:[joins[0].id,incident[leaf][0].id],shaft:shaft[0].id})
			continue
		}
		for(const arm of incident[end].filter(e=>!es.includes(e))){
			const tip=other(arm,end)
			if(!tips.has(tip)||tips.get(tip).length!==1||path.includes(tip))continue
			const [b]=tips.get(tip)
			if(b===a||!isolated.includes(b)||b.staff!==a.staff||!b.heads.length||b.lineIds.length!==1)continue
			const cross=incident[tip].filter(e=>other(e,tip)===peer)
			if(cross.length!==1)continue
			const loop=[arm,cross[0],last]
			if(!loop.every(e=>e.lineIds.includes(b.lineId))||!valid(loop)||!valid(es))continue
			const rail=arm.lineIds.filter(i=>rows.get(i)?.startsWith(a.staff+'/')&&cross[0].lineIds.includes(i))
			if(rail.length!==1||last.lineIds.some(i=>rows.has(i)))continue
			if(incident[tip].some(e=>!loop.includes(e)&&tips.has(other(e,tip))))continue
			out.push({line:lines[0],members:sorted([a.id,b.id]),joint,tip,row:rows.get(rail[0]),record:u.id,
				edges:sorted([...u.edges]),loop:sorted(loop.map(e=>e.id)),shaft:shaft[0].id})
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.members.some(i=>q.members.includes(i))||p.edges.some(i=>q.edges.includes(i))))).sort((a,b)=>a.line-b.line)
}
module.exports={hooks}
