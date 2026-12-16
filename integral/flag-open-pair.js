'use strict'
const {evidence,chain}=require('./beam-lanes')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const unique=a=>[...new Set(a)]
const sorted=a=>unique(a).sort((a,b)=>a-b)

// In staff order, an arm points into the interval between consecutive
// shafts. A separate stroke either shares the peer's port on a row,
// or ends at a mass on the next row. Never close a break in the ink.
function hooks(ctx,im){
	const {g,r,rows,free}=ctx,{incident,byId,ink,strokes}=evidence(ctx,im)
	const on=(e,s)=>s.lineIds.some(i=>ink(i).includes(e))
	const labels=e=>unique(e.lineIds.filter(i=>rows.has(i)&&ink(i).includes(e)).map(i=>rows.get(i)))
	const bare=s=>s.freePoint&&s.headPoint&&s.heads.length&&!s.beams.length&&!s.beamCount&&
		!r.links.beamStem.some(q=>q.stemId===s.id)&&!r.beamGroups.some(a=>a.includes(s.id))&&
		s.heads.every(i=>r.links.headStem.filter(q=>q.headId===i&&q.stemId===s.id).length===1)
	const end=s=>g.nodes.find(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1])?.id
	const u=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const at=v=>u([g.nodes[v].x,g.nodes[v].y])
	const out=[]
	for(const [slot,t] of r.signals.entries()){
		if(t.kind!=='steag-ambiguu'||t.stems?.length!==1||!t.items?.length)continue
		const s=r.stems.find(q=>q.id===t.stems[0])
		if(!s||!bare(s))continue
		const us=t.items.map(i=>r.unexplained.find(q=>q.kind==='trăsătură'&&q.kind===i.kind&&q.id===i.id))
		if(us.some(q=>!q?.edges?.length||q.class||q.touches.heads.length||q.touches.beams.length))continue
		const flag=us.flatMap(q=>q.edges.map(i=>byId.get(i)))
		const lines=unique(flag.flatMap(e=>e.lineIds.filter(i=>free(i)&&ink(i).includes(e))))
		if(lines.length!==1)continue
		const [hook]=lines,body=ink(hook),path=chain(body)
		if(!path||!body.every(e=>flag.includes(e)))continue
		const ports=[path[0],path.at(-1)].filter(v=>incident[v].some(e=>!body.includes(e)&&on(e,s)))
		if(ports.length!==1)continue
		const [root]=ports,tip=path[0]===root?path.at(-1):path[0]
		const dir=Math.sign(at(tip)-at(root)),order=v=>dir*(at(v)-at(root))
		const peers=r.stems.filter(q=>q!==s&&q.staff===s.staff&&q.freePoint&&dir*(u(q.freePoint)-at(root))>0)
			.sort((a,b)=>dir*(u(a.freePoint)-u(b.freePoint)))
		const [z]=peers
		if(!z||!bare(z)||peers[1]&&u(peers[1].freePoint)===u(z.freePoint))continue
		const peer=end(z),anchor=end(s)
		if(peer==null||anchor==null||order(peer)<=order(tip))continue
		const options=[]
		if(root===anchor&&incident[tip].length===1){
			const shaft=incident[root].filter(e=>!flag.includes(e)&&on(e,s))
			if(shaft.length!==1||flag.some(e=>!ends(e).includes(root)||incident[other(e,root)].length!==1))continue
			for(const bridge of incident[peer]){
				const v=other(bridge,peer),levels=labels(bridge)
				if(levels.length!==1||!levels[0].startsWith(s.staff+'/')||order(v)<=0||order(v)>=order(peer))continue
				const side=i=>incident[i].filter(e=>e!==bridge&&!on(e,z)&&labels(e).includes(levels[0]))
				const entry=incident[peer].filter(e=>on(e,z))
				if(side(v).length!==1||side(peer).length!==1||entry.length!==1||entry.includes(bridge))continue
				const support=[...shaft,...entry,...side(v),...side(peer)]
				options.push({bridge,support,detached:[s.id]})
			}
		}else{
			const tail=incident[root].filter(e=>other(e,root)===anchor&&on(e,s))
			const entry=incident[peer].filter(e=>e.lineIds.some(i=>z.lineIds.includes(i)))
			if(tail.length!==1||entry.length!==1)continue
			const cross=other(entry[0],peer),row=incident[tip].filter(e=>other(e,tip)===cross&&labels(e).length)
			if(row.length!==1||labels(row[0]).length!==1)continue
			const [label]=labels(row[0]),[staff,index]=label.split('/')
			if(+staff!==s.staff||!body.some(e=>labels(e).includes(label)))continue
			for(const record of strokes){
				if(record.class||record.edges.length!==1||!record.staves.includes(s.staff)||record.touches.stems.length||record.touches.heads.length||record.touches.beams.length)continue
				const bridge=byId.get(record.edges[0])
				if(!ends(bridge).every(v=>order(v)>0&&order(v)<order(peer)&&incident[v].length===1))continue
				const masses=ends(bridge).flatMap(v=>g.nodes[v].masses)
				if(masses.length!==1)continue
				const support=unique(g.masses[masses[0]].nodes.flatMap(v=>incident[v])).filter(e=>e!==bridge)
				const levels=unique(support.flatMap(labels))
				if(support.length!==2||levels.length!==1||!support.every(e=>labels(e).includes(levels[0])))continue
				const [st,j]=levels[0].split('/')
				if(st!==staff||Math.abs(+index-j)!==1)continue
				options.push({bridge,support:[...support,...tail,...entry,...row],detached:[s.id,z.id],record:record.id})
			}
		}
		for(const {bridge,support,detached,record} of options){
			const main=bridge.lineIds.filter(i=>free(i)&&ink(i).length===1&&ink(i)[0]===bridge)
			if(main.length!==1||main[0]===hook)continue
			const proof=unique([...flag,...support,bridge])
			if(!proof.every(e=>continuous([sampled(e)],g.nodes,im)))continue
			if(r.symbols.some(q=>q.lineIds?.some(i=>i===hook||i===main[0])||q.edges?.some(i=>i===bridge.id||body.some(e=>e.id===i))))continue
			out.push({slot,stem:s.id,peer:z.id,root,tip,primary:main[0],hook,detached,primaryRecord:record,
				records:sorted(us.filter(q=>q.edges.some(i=>body.some(e=>e.id===i))).map(q=>q.id)),
				bridge:bridge.id,arm:body.find(e=>ends(e).includes(root)).id,body:sorted(body.map(e=>e.id)),edges:sorted(proof.map(e=>e.id))})
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&([q.stem,q.peer].some(i=>i===p.stem||i===p.peer)||p.primary===q.primary||p.hook===q.hook))).sort((a,b)=>a.stem-b.stem)
}
module.exports={hooks}
