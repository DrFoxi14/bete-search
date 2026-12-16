'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
const xy=n=>[n.x,n.y]
function candidates({res,relations:r},im){
	const g=res.graph,{edges,at}=primitives(res),options=[]
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(row=>row.lineIds)))
	const claimed=new Set([...r.beams,...r.stems].flatMap(t=>t.lineIds))
	const busy=new Set([...(r.openFlagRuns||[]),...(r.detachedRuns||[])].flatMap(t=>t.stems))
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const node=p=>only(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))
	const between=(x,a,b)=>Math.min(a,b)<x&&x<Math.max(a,b)
	const arms=v=>at.get(v)||[]
	// Follow an uninterrupted primitive out of a terminal. At a crossing
	// only the paired continuation is admissible.
	function shaft(s,from){
		let v=from.id,prev
		const seen=new Set([v]),path=[]
		while(true){
			const e=only(arms(v).filter(e=>e!==prev&&edges.get(e.id).length===1&&s.lineIds.includes(edges.get(e.id)[0])&&
				(!prev||g.nodes[v].through.some(pair=>pair.includes(prev.id)&&pair.includes(e.id)))))
			if(!e)break
			v=other(e,v)
			if(seen.has(v))return
			seen.add(v)
			path.push(e.id)
			prev=e
		}
		if(path.length)return {v,path,seen}
	}
	function exits(v,end){
		const paths=[]
		for(const e of arms(v)){
			const walk=[],seen=new Set([v])
			let t=e,u=v
			while(t){
				u=other(t,u)
				if(seen.has(u))break
				seen.add(u)
				walk.push(t.id)
				if(u===end){paths.push(walk);break}
				t=only(arms(u).filter(q=>q!==t&&(other(q,u)===end||g.nodes[other(q,u)].degree!==1)))
			}
		}
		return paths
	}
	// Search consecutive terminals directly. Prior bridge detections are
	// neither necessary nor sufficient for this interpretation.
	const head=s=>r.heads.find(h=>h.id===s.heads[0])
	const byStaff=new Map()
	for(const s of r.stems){
		if(!s.freePoint)continue
		if(!byStaff.has(s.staff))byStaff.set(s.staff,[])
		byStaff.get(s.staff).push(s)
	}
	for(const seq of byStaff.values())seq.sort((a,b)=>U(a.freePoint)-U(b.freePoint))
	for(const [staff,seq] of byStaff)for(let i=0;i+3<seq.length;i++){
		const sides=[seq[i],seq[i+3]],mid=seq.slice(i+1,i+3)
		if(sides.some(s=>s.heads.length!==1||!head(s)))continue
		const [lo,hi]=sides.map(s=>U(xy(head(s))))
		if(mid.some(s=>!between(U(s.freePoint),lo,hi)||!s.headPoint||!head(s)))continue
		if(mid.some(s=>s.heads.length!==1||!head(s).hollow||head(s).stems.length!==1||
			r.signals.some(q=>q.stems?.includes(s.id)||q.heads?.includes(head(s).id))||
			r.symbols.some(q=>q.heads?.includes(head(s).id))||r.links.accidentalHead.some(q=>q.headId===head(s).id)))continue
		const all=[...sides,...mid]
		if(all.some(s=>s.staff!==staff||s.beams.length||s.beamCount||busy.has(s.id)))continue
		const free=r.unexplained.filter(u=>u.kind==='masă'&&u.staves.includes(staff)&&!u.touches.heads.length&&!u.touches.stems.length&&!u.touches.beams.length&&!u.touches.barlines.length)
		const masses=free.map(u=>g.masses.find(m=>m.id===u.id)).filter(m=>m&&between(U(xy(m)),lo,hi))
		for(const left of sides){
			const right=sides.find(s=>s!==left)
			const a=node(left.freePoint),b=node(right.freePoint)
			if(!a||!b)continue
			const cap=only(g.masses.filter(m=>m.nodes.includes(a.id)))
			if(!cap)continue
			const order=Math.sign(U(xy(head(right)))-U(xy(head(left))))
			const [one,two]=mid.sort((s,t)=>order*(U(s.freePoint)-U(t.freePoint)))
			const available=masses.filter(m=>m!==cap).sort((s,t)=>order*(U(xy(s))-U(xy(t))))
			if(available.length!==mid.length)continue
			const [x,y]=available
			const gap=(m,a,b)=>between(U(xy(m)),U(a),U(b))
			const leading=gap(x,xy(head(left)),one.freePoint)&&gap(y,one.freePoint,two.freePoint)
			const trailing=gap(x,one.freePoint,two.freePoint)&&gap(y,two.freePoint,xy(head(right)))
			if(!leading&&!trailing)continue
			const tips=mid.map(s=>node(s.freePoint))
			if(tips.some(n=>!n))continue
			const l=shaft(one,tips[0]),h=shaft(two,tips[1])
			if(!l||!h||!cap.nodes.includes(l.v)||!l.seen.has(node(one.headPoint)?.id)||!h.seen.has(node(two.headPoint)?.id))continue
			for(const bridge of arms(h.v)){
				const line=only(edges.get(bridge.id)),u=other(bridge,h.v)
				if(line===undefined||rows.has(line)||claimed.has(line))continue
				const first=arms(l.v).filter(e=>other(e,l.v)===u)
				if(first.length!==2||!first.some(e=>edges.get(e.id).includes(line)))continue
				const peers=arms(h.v).filter(e=>edges.get(e.id).includes(line)&&e!==bridge)
				const last=peers.filter(e=>peers.some(q=>q!==e&&other(e,h.v)===other(q,h.v)))
				if(last.length!==2||other(last[0],h.v)!==other(last[1],h.v))continue
				const w=other(last[0],h.v),tails=exits(w,b.id)
				if(tails.length!==2||new Set(tails.flat()).size!==tails.flat().length)continue
				const nodes=g.nodes.slice()
				nodes[a.id]={...a,pixels:[...a.pixels,...cap.runs.flatMap(([j,p,q])=>Array.from({length:q-p+1},(_,i)=>[p+i,j]))]}
				const ends=[a,b].map((n,i)=>only(arms(n.id).filter(e=>edges.get(e.id).some(k=>[left,right][i].lineIds.includes(k)))))
				if(ends.some(e=>!e))continue
				const ids=[...l.path,...h.path,...first.map(e=>e.id),bridge.id,...last.map(e=>e.id),...tails.flat(),...ends.map(e=>e.id)]
				if(!supported(ids.map(k=>g.edges[k]),nodes,im))continue
				options.push({stems:[left.id,one.id,two.id,right.id],masses:[x.id,y.id],cap:cap.id,ids,line,
					tips:[a.id,l.v,h.v,b.id],bridge:bridge.id,loops:[first,last].map(es=>es.map(e=>e.id)),tails})
			}
		}
	}
	return options.filter(p=>!options.some(q=>q!==p&&(p.stems.some(i=>q.stems.includes(i))||p.masses.some(i=>q.masses.includes(i)))))
}
module.exports={candidates}
function apply({res,relations:r},p){
	const g=res.graph,ss=p.stems.map(i=>r.stems.find(s=>s.id===i))
	const heads=ss.map(s=>r.heads.find(h=>h.id===s.heads[0]))
	const links=ss.map(s=>only(r.links.headStem.filter(t=>t.stemId===s.id)))
	const prior=structuredClone({stems:ss,heads,links})
	const id=1+Math.max(-1,...r.beams.map(b=>b.id))
	for(const [j,mass] of p.masses.entries()){
		const i=j+1,s=ss[i],h=heads[i],m=g.masses.find(m=>m.id===mass)
		const replacement={id:h.id,x:m.x,y:m.y,mass,staff:s.staff,stems:[s.id],size:[0,0],
			hypothesis:true,duration:null,alternatives:[{fill:'unresolved'}]}
		r.heads[r.heads.indexOf(h)]=replacement
		r.links.headStem[r.links.headStem.indexOf(links[i])]={headId:h.id,stemId:s.id,hypothesis:true,contact:'gap'}
		s.headPoint=s.freePoint
		s.freePoint=xy(g.nodes[p.tips[i]])
		;[s.x1,s.y1]=s.headPoint
		;[s.x2,s.y2]=s.freePoint
		for(const k of ['dir','u','vTop','vBottom','length'])delete s[k]
	}
	const a=g.nodes[p.tips[0]],b=g.nodes[p.tips.at(-1)]
	r.beams.push({id,lineId:p.line,lineIds:[p.line],stems:p.stems,x1:a.x,y1:a.y,x2:b.x,y2:b.y,
		hypothesis:true,multiplicity:[1,2],edges:[...p.loops.flat(),p.bridge,...p.tails.flat()]})
	r.beamGroups.push([...p.stems])
	for(const s of ss){
		s.alternatives=[...(s.alternatives||[]),{source:'pen-lenses',beamCount:0},{source:'pen-lenses',beamCount:2}]
		Object.assign(s,{hypothesis:true,beams:[id],beamCount:1})
		r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true,contact:'joint'})
	}
	for(const h of heads)h.duration=null
	r.signals.push({kind:'grindă-ambiguă',source:'pen-lenses',proof:p,beam:id,stems:p.stems,heads:heads.map(h=>h.id),
		prior,hypothesis:true,note:'Buclele au traseu comun. Asocierea maselor separate și numărul grinzilor rămân deschise.'})
}
module.exports.apply=apply
