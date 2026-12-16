'use strict'
const {evidence,chain}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const unique=a=>[...new Set(a)]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
// Preserve a shared row segment as part of both paths. At each end of
// the common segment the primitive must continue along its own branch.
function branches(ctx,im){
	const {g,r,raw,rows,free}=ctx,{incident,ink,valid}=evidence(ctx,im)
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const out=[]
	for(const line of raw.keys()){
		if(!free(line))continue
		const es=ink(line),vs=chain(es)
		if(!vs||!valid(es)||es.some(e=>claimed.has(e.id)))continue
		const leaves=[vs[0],vs.at(-1)].filter(v=>incident[v].length===1&&!g.nodes[v].masses.length)
		if(leaves.length!==1)continue
		if(vs[0]!==leaves[0])vs.reverse()
		const crossings=[]
		for(const v of vs.slice(1,-1)){
			const inside=incident[v].filter(e=>es.includes(e)),outside=incident[v].filter(e=>!es.includes(e))
			if(!outside.length)continue
			if(outside.length!==1||!g.nodes[v].through.some(pair=>pair.every(i=>inside.some(e=>e.id===i))))break
			const labels=unique(outside[0].lineIds.map(i=>rows.get(i)).filter(Boolean))
			if(labels.length!==1)break
			crossings.push({v,row:labels[0],edge:outside[0]})
		}
		if(crossings.length!==2||crossings[0].row!==crossings[1].row)continue
		const [{v:a,row},{v:b}]=crossings
		if(vs.slice(1,-1).some(v=>v!==a&&v!==b&&incident[v].length!==2))continue
		const middle=vs.slice(vs.indexOf(a),vs.indexOf(b)+1)
		if(es.some(e=>ends(e).every(v=>middle.includes(v))&&!e.lineIds.some(i=>rows.get(i)===row)))continue
		const sides=crossings.map(t=>t.edge)
		if(!valid([...es,...sides]))continue
		const v=vs.at(-1)
		if(incident[v].length!==2)continue
		const [tail]=incident[v].filter(e=>!es.includes(e))
		if(!tail||!valid([tail])||claimed.has(tail.id))continue
		for(const s of r.stems){
			if(!row.startsWith(s.staff+'/')||!s.lineIds.some(i=>tail.lineIds.includes(i)))continue
			const candidates=[v]
			if(tail.lineIds.includes(line))candidates.push(tail.a+tail.b-v)
			for(const role of ['headPoint','freePoint']){
				const p=s[role]
				if(!p)continue
				const tip=candidates.find(j=>g.nodes[j].x===p[0]&&g.nodes[j].y===p[1])
				if(tip===undefined)continue
				const points=es.slice().sort((a,b)=>a.id-b.id).flatMap(e=>e.points).sort((p,q)=>p[0]-q[0]||p[1]-q[1])
				const mean=j=>points.reduce((sum,p)=>sum+p[j],0)/points.length
				out.push({stem:s.id,line,tip,role,row,leaf:vs[0],junctions:[a,b],track:ids(es),sides:ids(sides),tail:tail.id,x:mean(0),y:mean(1)})
			}
		}
	}
	return out.filter(c=>!out.some(t=>t!==c&&(t.line===c.line||t.stem===c.stem)))
}
module.exports={branches}

// Both ends must have independent witnesses on the staff. An open end
// is an ordering constraint, never a claim of continuous ink.
function paired(ctx,im){
	const {g,r,isolated,free,raw}=ctx,{incident,ink,valid}=evidence(ctx,im)
	const {continuous}=require('./beam-sets')
	const heads=branches(ctx,im)
	if(heads.length<2)return []
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const U=i=>g.nodes[i].x*r.frame.d[0]+g.nodes[i].y*r.frame.d[1]
	const at=(v,p)=>p&&g.nodes[v].x===p[0]&&g.nodes[v].y===p[1]
	const options=[]
	for(const signal of r.signals.filter(t=>t.kind==='punte-deschisă'&&t.near?.length===1)){
		const outer=isolated.find(s=>s.id===signal.near[0])
		if(!outer||outer.heads.length!==1||!outer.headPoint)continue
		const reversed=heads.find(t=>t.stem===outer.id&&t.role==='freePoint')
		if(!reversed)continue
		const ss=signal.stems.map(i=>isolated.find(s=>s.id===i))
		if(ss.some(s=>!s?.freePoint||s.staff!==outer.staff))continue
		const anchors=ss.filter(s=>s.heads.length),missing=ss.filter(s=>!s.heads.length)
		if(anchors.length<2||missing.length!==1)continue
		const [loose]=missing,detached=heads.find(t=>t.stem===loose.id&&t.role==='headPoint')
		if(!detached)continue
		const terminals=s=>unique(s.lineIds.flatMap(ink).flatMap(ends))
		const tips=terminals(loose).filter(v=>at(v,loose.freePoint)&&incident[v].length===1&&!g.nodes[v].masses.length)
		const roots=terminals(outer).filter(v=>at(v,outer.headPoint)&&incident[v].length===1&&g.nodes[v].masses.length===1)
		if(tips.length!==1||roots.length!==1)continue
		const [tip]=tips,[root]=roots,mass=g.masses[g.nodes[root].masses[0]]
		if(!mass.nodes.includes(root)||r.symbols.some(t=>t.masses?.includes(mass.id)))continue
		const h=r.heads.find(h=>h.id===outer.heads[0])
		if(!h||h.stems.length!==1||h.x!==mass.x||h.y!==mass.y||r.links.accidentalHead?.some(t=>t.headId===h.id))continue
		for(const line of raw.keys()){
			if(!free(line)||line===reversed.line||line===detached.line)continue
			const track=ink(line),vs=chain(track)
			if(!vs||!valid(track)||track.some(e=>claimed.has(e.id)))continue
			if(mass.nodes.includes(vs[0]))vs.reverse()
			const end=vs.at(-1),leaf=vs[0]
			if(!mass.nodes.includes(end)||!g.nodes[end].masses.includes(mass.id)||incident[end].length!==1)continue
			if(incident[leaf].length!==1||g.nodes[leaf].masses.length||leaf===tip)continue
			const points=[]
			for(const [y,l,h] of mass.runs)for(let x=l;x<=h;x++)points.push([x,y])
			if(!points.length||!continuous([{a:root,b:end,points}],g.nodes,im))continue
			const interior=vs.slice(1,-1).filter(v=>anchors.some(s=>at(v,s.freePoint)))
			const ordered=interior.map(v=>anchors.find(s=>at(v,s.freePoint)))
			if(unique(ordered).length!==anchors.length||ordered.length!==anchors.length)continue
			const gates=[leaf,...interior,end],order=[leaf,tip,...interior,end],sign=Math.sign(U(end)-U(leaf))
			if(order.some((v,i)=>i&&sign*(U(v)-U(order[i-1]))<=0))continue
			if(interior.some(v=>!g.nodes[v].through.some(pair=>pair.every(i=>track.some(e=>e.id===i)))))continue
			const ssAll=[loose,...ordered,outer],ports=[tip,...interior,root]
			const arms=ssAll.map((s,i)=>unique(s.lineIds.flatMap(ink)).filter(e=>!track.includes(e)&&ends(e).includes(ports[i])))
			if(arms.some(a=>a.length!==1||!valid(a)||claimed.has(a[0].id)))continue
			if(r.stems.some(s=>!ssAll.includes(s)&&s.lineIds.flatMap(ink).some(e=>ends(e).some(v=>vs.includes(v)))))continue
			const witnesses=[detached,reversed],stems=ssAll.map(s=>s.id)
			options.push({line,stems,staff:outer.staff,gates,ports,other:outer.id,loose:loose.id,head:h.id,
				witnesses,mass:mass.id,tracks:[ids(track)],bridges:ids(arms.flat()),gap:{leaf,tip}})
		}
	}
	return options.filter(c=>!options.some(t=>t!==c&&(t.line===c.line||t.stems.some(i=>c.stems.includes(i)))))
}
module.exports.paired=paired
