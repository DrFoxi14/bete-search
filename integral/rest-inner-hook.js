'use strict'
const {massForks}=require('./rest-mass-fork')
const {evidence}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)

// The graph has split the two sides of the hook inside a single ink
// mass. Require the original pixels to join both to the same exit.
function inner({ctx,incident,ink,valid,U,V,s,m,inside,fork,tip,arms,near,tail,path,labels,owned}){
	const {g,free}=ctx
	if(arms.length||near.length!==1||m.holes||m.faces.length)return
	const [arm]=near
	if(arm.a===arm.b||!arm.lineIds.some(i=>free(i)&&ink(i).includes(arm)))return
	if(ends(arm).some(v=>incident[v].length!==1||U(g.nodes[v])>=U(g.nodes[fork])||V(g.nodes[v])>=V(g.nodes[fork])))return
	const isolated=m.nodes.filter(v=>!incident[v].length)
	if(isolated.length!==1)return
	const [apex]=isolated
	if(U(g.nodes[apex])<=U(g.nodes[fork])||V(g.nodes[apex])>=V(g.nodes[fork]))return
	if(incident[fork].length!==1||!tail.every(e=>s.lineIds.some(i=>e.lineIds.includes(i))))return
	const support=[],levels=[],sides=new Map()
	for(const v of path.vertices.slice(1)){
		for(const e of incident[v]){
			if(tail.includes(e))continue
			const other=ends(e).find(i=>i!==v),ls=labels(e)
			if(other==null||inside(other)||path.vertices.includes(other)||ls.length!==1||!ls[0].startsWith(s.staff+'/'))return
			const [level]=ls
			if(!sides.has(level)){
				if(levels.length&&Number(level.split('/')[1])!==Number(levels.at(-1).split('/')[1])+1)return
				levels.push(level)
				sides.set(level,[])
			}
			if(level!==levels.at(-1))return
			sides.get(level).push(U(g.nodes[other])-U(g.nodes[v]))
			support.push(e)
		}
	}
	if(levels.length<2)return
	for(const reach of sides.values())if(reach.length!==2||!reach.some(d=>d<0)||!reach.some(d=>d>0))return
	const runs=m.runs.map(([y,x,z])=>({a:fork,b:apex,points:[[x,y],[z,y]]}))
	const body=[...tail,arm]
	if(body.some(e=>owned.has(e.id))||!valid([...body,...runs])||!valid([...body,...runs,...support]))return
	return {fork,tip,apex,edges:ids(body),support:ids(support),masses:[m.id],levels}
}
function innerHooks(ctx,im){
	const options=massForks(ctx,im,inner,true)
	if(!options.length)return options
	const {r,g,rows}=ctx,{byId,incident,valid,ink}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const used=new Set([...r.symbols.flatMap(t=>t.masses||[]),...r.signals.flatMap(t=>(t.items||[]).filter(z=>z.kind==='masă').map(z=>z.id)),...options.flatMap(c=>c.proof.masses)])
	for(const c of options){
		if(r.signals.some(t=>t.heads?.includes(c.heads[0])||t.stems?.includes(c.stem)))continue
		const p=c.proof,m=g.masses[p.masses[0]]
		const onRow=e=>e.lineIds.some(i=>rows.get(i)===p.levels[0]&&ink(i).includes(e))
		const first=p.support.map(i=>byId.get(i)).filter(onRow)
		const vs=new Set(p.edges.flatMap(i=>ends(byId.get(i))))
		const right=first.filter(e=>ends(e).some(v=>!vs.has(v)&&U(g.nodes[v])>U(m)))
		if(right.length!==1)continue
		const [arm]=right,end=ends(arm).find(i=>!vs.has(i))
		if(g.nodes[end].masses.length!==1)continue
		const [id]=g.nodes[end].masses,d=g.masses[id]
		if(used.has(id)||d.holes||d.faces.length||U(d)<=U(m))continue
		if(d.nodes.length!==2||d.nodes.some(v=>incident[v].length!==1))continue
		const exit=d.nodes.find(v=>v!==end),next=incident[exit][0]
		if(!onRow(next)||!ends(next).some(v=>U(g.nodes[v])>U(d)))continue
		if(r.symbols.some(t=>t.edges?.some(i=>i===arm.id||i===next.id)))continue
		const runs=d.runs.map(([y,x,z])=>({a:end,b:exit,points:[[x,y],[z,y]]}))
		if(!valid([arm,next,...runs]))continue
		p.dot={mass:id,entry:arm.id,exit:next.id}
	}
	const claimed=options.map(t=>t.proof.dot?.mass)
	for(const c of options)if(c.proof.dot&&claimed.filter(i=>i===c.proof.dot.mass).length!==1)delete c.proof.dot
	return options
}
module.exports={innerHooks}
