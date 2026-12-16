'use strict'
const {evidence}=require('./beam-lanes')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)

// A row crosses two shafts and continues beyond each. An independent
// stroke closes the circuit at their ends. Keep the flag reading live.
function hooks(ctx,im){
	const {g,r,rows,free}=ctx,{incident,byId,ink}=evidence(ctx,im)
	const on=(e,s)=>s.lineIds.some(i=>ink(i).includes(e))
	const level=e=>[...new Set(e.lineIds.filter(i=>rows.has(i)&&ink(i).includes(e)).map(i=>rows.get(i)))]
	const bare=r.stems.filter(s=>s.heads.length&&s.freePoint&&!s.beams.length&&!s.beamCount&&
		!r.links.beamStem.some(q=>q.stemId===s.id)&&!r.beamGroups.some(a=>a.includes(s.id))&&
		s.heads.every(i=>r.links.headStem.filter(q=>q.stemId===s.id&&q.headId===i).length===1))
	const out=[]
	function port(s,e,root){
		const v=other(e,root)
		const end=i=>g.nodes[i].x===s.freePoint[0]&&g.nodes[i].y===s.freePoint[1]
		if(end(v))return []
		const tail=incident[v].filter(q=>q!==e&&q.lineIds.some(i=>s.lineIds.includes(i))&&
			end(other(q,v))&&incident[other(q,v)].length===1)
		if(tail.length===1)return tail
	}
	for(const [slot,t] of r.signals.entries()){
		if(t.kind!=='steag-ambiguu'||t.stems?.length!==1||t.items?.length!==1)continue
		const s=bare.find(q=>q.id===t.stems[0]),[item]=t.items
		if(!s||item.kind!=='trăsătură')continue
		const u=r.unexplained.find(q=>q.kind===item.kind&&q.id===item.id)
		if(!u||u.class||u.edges.length!==1||u.touches.stems.length!==1||u.touches.stems[0]!==s.id)continue
		const arm=byId.get(u.edges[0]),tip=ends(arm).find(i=>incident[i].length===1&&!g.nodes[i].masses.length)
		if(tip==null)continue
		const root=other(arm,tip),lines=arm.lineIds.filter(i=>free(i)&&ink(i).length===1&&ink(i)[0]===arm)
		if(lines.length!==1||level(arm).length)continue
		for(const row of incident[root]){
			const levels=level(row)
			if(levels.length!==1||!levels[0].startsWith(s.staff+'/'))continue
			const [label]=levels,peer=other(row,root)
			const side=v=>incident[v].filter(e=>e!==row&&level(e).includes(label))
			const left=side(root)
			if(left.length!==1)continue
			for(const a of incident[root].filter(e=>e!==arm&&e!==row&&on(e,s))){
				const first=port(s,a,root)
				if(!first)continue
				const x=other(a,root)
				for(const bridge of incident[x].filter(e=>e!==a&&level(e).includes(label))){
					const primary=bridge.lineIds.filter(i=>rows.get(i)===label&&ink(i).length===1&&ink(i)[0]===bridge)
					if(primary.length!==1||ctx.used.has(primary[0]))continue
					const y=other(bridge,x)
					if(new Set([root,peer,x,y]).size!==4||[root,peer,x,y].some(i=>g.nodes[i].masses.length))continue
					const span=incident[peer].filter(e=>other(e,peer)===y)
					if(span.length!==1)continue
					const [b]=span,right=side(peer).filter(e=>e!==b)
					if(right.length!==1)continue
					for(const z of bare.filter(q=>q!==s&&q.staff===s.staff&&on(b,q))){
						const second=port(z,b,peer)
						if(!second)continue
						const enter=incident[root].filter(e=>e!==a&&e!==row&&on(e,s))
						const exit=incident[peer].filter(e=>e!==b&&e!==row&&on(e,z))
						if(enter.length!==1||exit.length!==1)continue
						const proof=[arm,row,a,b,bridge,...left,...right,...enter,...exit,...first,...second]
						if(new Set(proof).size!==proof.length||!proof.every(e=>continuous([sampled(e)],g.nodes,im)))continue
						if(r.symbols.some(q=>q.lineIds?.some(i=>lines.includes(i)||primary.includes(i))||q.edges?.some(i=>i===arm.id||i===bridge.id)))continue
						out.push({slot,stem:s.id,peer:z.id,root,tip,level:label,primary:primary[0],hook:lines[0],record:u.id,
							bridge:bridge.id,arm:arm.id,edges:sorted(proof.map(e=>e.id))})
					}
				}
			}
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&([q.stem,q.peer].some(i=>i===p.stem||i===p.peer)||p.primary===q.primary||p.hook===q.hook))).sort((a,b)=>a.stem-b.stem)
}
module.exports={hooks}
