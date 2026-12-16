'use strict'
const {evidence}=require('./beam-lanes')
const {terminalSample}=require('./terminal-sample')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const ids=es=>[...new Set(es.map(e=>e.id))].sort((a,b)=>a-b)

// A row leaves one side of the shaft and resumes on the far side of
// the branch. Its two arms must be sampled independently of the fork.
function rowForks(ctx,im){
	const {g,r,rows}=ctx
	const {incident,valid,ink}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const owned=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const labels=e=>[...new Set(e.lineIds.filter(i=>rows.has(i)&&ink(i).includes(e)).map(i=>rows.get(i)))]
	const out=[]
	for(const s of r.stems){
		if(s.heads.length!==1||!s.headPoint||s.lineIds.length!==1)continue
		const base=r.heads.find(h=>h.id===s.heads[0])
		if(!base||base.staff!==s.staff||base.stems.length!==1)continue
		const line=s.lineIds[0],shaft=ink(line).filter(e=>!labels(e).length)
		const at=i=>g.nodes[i].x===s.headPoint[0]&&g.nodes[i].y===s.headPoint[1]
		const contacts=[...new Set(shaft.flatMap(ends).filter(at))]
		if(contacts.length!==1)continue
		const options=[]
		for(const v of new Set(shaft.flatMap(ends))){
			if(at(v)||g.nodes[v].masses.length)continue
			const sides=incident[v].filter(e=>labels(e).length)
			if(sides.length!==1||labels(sides[0]).length!==1)continue
			const [side]=sides,[level]=labels(side)
			if(!level.startsWith(s.staff+'/'))continue
			for(const bridge of incident[v].filter(e=>!shaft.includes(e)&&e!==side)){
				const w=other(bridge,v)
				if(w===v||g.nodes[w].masses.length)continue
				const back=incident[w].filter(e=>labels(e).includes(level))
				if(back.length!==1||labels(back[0]).length!==1)continue
				const a=U(g.nodes[other(side,v)]),b=U(g.nodes[v]),c=U(g.nodes[w]),d=U(g.nodes[other(back[0],w)])
				if(!((a>b&&b>c&&c>d)||(a<b&&b<c&&c<d)))continue
				const arms=incident[w].filter(e=>e!==bridge&&e!==back[0])
				let fork=w,extension=[]
				if(arms.length===1){
					const [e]=arms
					fork=other(e,w)
					extension=[e]
				}
				const leaves=extension.length?incident[fork].filter(e=>!extension.includes(e)):arms
				if(leaves.length!==2||g.nodes[fork].masses.length)continue
				const tips=leaves.map(e=>other(e,fork))
				if(tips[0]===tips[1]||tips.some(i=>incident[i].length!==1||g.nodes[i].masses.length))continue
				const body=[bridge,...extension,...leaves]
				if(body.some(e=>owned.has(e.id)||labels(e).length))continue
				const lines=bridge.lineIds.filter(i=>!rows.has(i)&&i!==line&&body.every(e=>e.lineIds.includes(i))&&ink(i).includes(bridge)&&leaves.some(e=>ink(i).includes(e)))
				if(lines.length!==1)continue
				const samples=leaves.map((e,i)=>terminalSample(e,g.nodes,tips[i]))
				if(samples.some(e=>!e))continue
				const actual=[bridge,...extension,...samples]
				if(!valid(actual)||!valid([...actual,side,...back]))continue
				const [branchLine]=lines
				const competingBeams=r.beams.filter(t=>t.lineIds.includes(branchLine)).map(t=>t.id).sort((a,b)=>a-b)
				options.push({root:v,far:w,bridge:bridge.id,branchLine,competingBeams,level,edges:ids(body),support:ids([side,...back]),tips:tips.sort((a,b)=>a-b)})
			}
		}
		if(options.length!==2)continue
		options.sort((a,b)=>V(g.nodes[a.root])-V(g.nodes[b.root]))
		const [a,b]=options
		if(Number(b.level.split('/')[1])!==Number(a.level.split('/')[1])+1)continue
		if((U(g.nodes[a.far])-U(g.nodes[a.root]))*(U(g.nodes[b.far])-U(g.nodes[b.root]))<=0)continue
		const [end]=contacts
		const connect=(i,j)=>shaft.filter(e=>ends(e).includes(i)&&ends(e).includes(j))
		const middle=connect(a.root,b.root),last=[...connect(a.root,end),...connect(b.root,end)]
		if(middle.length!==1||last.length!==1||!valid([...middle,...last]))continue
		if(a.edges.some(i=>b.edges.includes(i)))continue
		for(const p of options)out.push({stem:s.id,staff:s.staff,proof:{...p,shaft:ids([...middle,...last])}})
	}
	return out.filter(c=>!out.some(t=>t.stem!==c.stem&&out.some(u=>u.stem===c.stem&&u.proof.edges.some(i=>t.proof.edges.includes(i))))).sort((a,b)=>a.stem-b.stem||a.proof.root-b.proof.root)
}
module.exports={rowForks}
