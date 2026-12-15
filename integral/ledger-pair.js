'use strict'
const {evidence,chain}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const unique=a=>[...new Set(a)]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
function pairs(ctx,im){
	const {g,r,rows,free}=ctx,{incident,byId,ink,valid,strokes}=evidence(ctx,im)
	const usable=strokes.filter(t=>t.class!=='linie-suplimentară')
	const open=new Set(usable.flatMap(t=>t.edges))
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const u=i=>U(g.nodes[i]),v=i=>V(g.nodes[i])
	const bare=i=>!g.nodes[i].masses.length
	const leaf=i=>bare(i)&&incident[i].length===1
	const spans=(vs,x)=>vs.some(i=>u(i)<x)&&vs.some(i=>u(i)>x)
	const on=(e,k)=>e.lineIds.some(i=>rows.get(i)===k)
	const lines=e=>e.lineIds.filter(i=>free(i)&&ink(i).includes(e))
	const singles=usable.filter(t=>t.edges.length===1).map(t=>byId.get(t.edges[0]))
	const floating=singles.filter(e=>ends(e).every(leaf)&&lines(e).length===1&&valid([e]))
	const out=[]
	// Keep the full ordered sequence of row contacts. A change of
	// primitive is allowed only at an edge sampled by both carriers.
	function shafts(st,row){
		const options=[]
		for(const t of usable){
			if(!t.staves?.includes(st.id))continue
			const es=t.edges.map(id=>byId.get(id)),path=chain(es)
			if(!path||!path.every(bare)||!valid(es))continue
			for(const vs of [path,[...path].reverse()]){
				const start=vs[0],tip=vs.at(-1)
				if(!incident[start].some(e=>on(e,st.id+'/'+row)&&!es.includes(e)))continue
				const seq=vs.slice(1).map((w,j)=>es.find(e=>ends(e).includes(w)&&ends(e).includes(vs[j])))
				const primary=lines(seq[0])
				if(primary.length!==1)continue
				const [line]=primary
				const changes=seq.filter(e=>!ink(line).includes(e))
				let extension
				if(changes.length){
					const cut=seq.indexOf(changes[0])
					if(changes.length!==seq.length-cut)continue
					const extra=lines(seq[cut-1]).filter(i=>changes.every(e=>ink(i).includes(e)))
					if(extra.length!==1)continue
					extension=extra[0]
				}
				options.push({line,extension,start,tip,vs,shaft:ids(es)})
			}
		}
		return options
	}
	function ladders(st,row,parts){
		const [a,b]=parts,step=row===0?1:-1
		if(a.vs.length!==b.vs.length||a.vs.length<3)return
		const rungs=[]
		for(let i=0;i<a.vs.length-1;i++){
			const k=st.id+'/'+(row+i*step)
			const es=incident[a.vs[i]].filter(e=>other(e,a.vs[i])===b.vs[i]&&on(e,k))
			if(es.length!==1||!valid(es))return
			rungs.push(es[0].id)
		}
		const bars=usable.filter(t=>t.edges.every(i=>!a.shaft.includes(i)&&!b.shaft.includes(i))).map(t=>t.edges.map(i=>byId.get(i)))
			.filter(es=>{
				const vs=chain(es)
				return vs&&[vs[0],vs.at(-1)].every(i=>i===a.tip||i===b.tip)&&valid(es)
			})
		if(bars.length!==1)return
		const [bridge]=bars
		const carriers=bridge[0].lineIds.filter(i=>free(i)&&bridge.every(e=>e.lineIds.includes(i))&&
			bridge.some(e=>ink(i).includes(e))&&parts.every(p=>incident[p.tip].some(e=>p.shaft.includes(e.id)&&e.lineIds.includes(i))))
		if(carriers.length!==1)return
		const [line]=carriers
		const all=[...a.shaft,...b.shaft,...rungs,...ids(bridge)]
		if(!valid(all.map(i=>byId.get(i))))return
		return {rungs,bars:[{line,edges:ids(bridge),members:[0,1]}]}
	}
	function exterior(st,row,parts){
		const [a,b]=parts,dir=row===0?-1:1
		const outside=p=>(V(p)-st.rows[row].a-st.rows[row].b*U(p))*dir
		const steps=parts.map(p=>floating.filter(e=>spans(ends(e),u(p.start))&&ends(e).every(i=>outside(g.nodes[i])>0)))
		if(steps.some(es=>!es.length))return []
		const claims=new Set(r.signals.flatMap(t=>t.items?.filter(q=>q.kind==='masă').map(q=>q.id)||[]))
		const options=[]
		for(const m of g.masses){
			if(!m.nodes.length||claims.has(m.id)||outside(m)<=0||!spans(m.nodes,u(b.start)))continue
			if(!r.unexplained.some(t=>t.kind==='masă'&&t.id===m.id)||r.heads.some(h=>h.x===m.x&&h.y===m.y))continue
			for(const w of m.nodes)for(const link of incident[w]){
				const center=other(link,w)
				if(!open.has(link.id)||!bare(center)||!valid([link])||u(center)>=u(w))continue
				const arms=incident[center].filter(e=>open.has(e.id)&&leaf(other(e,center)))
				if(arms.length!==1)continue
				const [arm]=arms,primitives=lines(arm)
				if(primitives.length!==1||!valid([link,arm]))continue
				const runs=m.runs.map(([y,x,z])=>({a:w,b:w,points:[[x,y],[z,y]]}))
				if(!valid([arm,link,...runs]))continue
				const ledgers=[]
				for(const [i,es] of steps.entries()){
					const h=i?m:g.nodes[center]
					const between=es.filter(e=>spans(ends(e),U(h))&&ends(e).every(j=>outside(g.nodes[j])<outside(h)))
					if(!between.length||between.some(e=>spans(ends(e),u(parts[1-i].start))))break
					ledgers.push(between.map(e=>[e.id]).sort((a,b)=>a[0]-b[0]))
				}
				if(ledgers.length!==2)continue
				// A ledger crossing the mass may remain as a fork or as
				// separate arms ending inside the same connected ink.
				const fragments=singles.filter(e=>e!==link&&ends(e).some(i=>m.nodes.includes(i))&&valid([e])&&
					ends(e).every(i=>outside(g.nodes[i])<outside(m)&&outside(g.nodes[i])>0))
				const carriers=unique(fragments.flatMap(lines))
				for(const line of carriers){
					const es=fragments.filter(e=>ink(line).includes(e))
					const vs=unique(es.flatMap(ends))
					if(spans(vs,U(m))&&valid([...es,...runs]))ledgers[1].push(ids(es))
				}
				const split=fragments.filter(e=>!e.lineIds.length)
				if(split.length===2&&spans(split.flatMap(ends),U(m))&&split.every(e=>!spans(ends(e),U(m)))&&valid([...split,...runs]))ledgers[1].push(ids(split))
				const flat=ledgers.flat(2)
				if(unique(flat).length!==flat.length)continue
				options.push({center,head:primitives[0],mass:m.id,arm:arm.id,link:link.id,ledgers})
			}
		}
		return options
	}
	for(const st of r.staves)for(const row of [0,st.rows.length-1]){
		const candidates=shafts(st,row)
		for(const a of candidates)for(const b of candidates){
			if(u(a.start)>=u(b.start)||a.line===b.line)continue
			const parts=[a,b],structure=ladders(st,row,parts)
			if(!structure)continue
			const choices=exterior(st,row,parts)
			if(choices.length!==1)continue
			const [h]=choices
			out.push({staff:st.id,...structure,parts:[{...a,head:h.head,center:h.center},{...b,mass:h.mass}],...h})
		}
	}
	return out.filter(c=>!out.some(t=>t!==c&&(t.mass===c.mass||t.head===c.head||t.parts.some(p=>c.parts.some(q=>p.line===q.line)))))
}
module.exports={pairs}
