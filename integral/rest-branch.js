'use strict'
const {openForks}=require('./rest-fork-open')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const ids=a=>a.map(e=>e.id).sort((a,b)=>a-b)

// A terminal tree above the first crossing, with a common primitive
// through the branch and into the returning arm.
function tree({ctx,incident,ink,U,V,start},entry){
	const {g,free}=ctx
	const joint=other(entry,start)
	if(V(joint)>=V(start)||g.nodes[joint].masses.length)return
	const sides=incident[joint].filter(e=>e!==entry)
	if(sides.length!==2)return
	const back=sides.find(e=>U(other(e,joint))<U(joint)),end=sides.find(e=>U(other(e,joint))>U(joint))
	if(!back||!end||incident[other(end,joint)].length!==1)return
	const split=other(back,joint),leaves=incident[split].filter(e=>e!==back)
	if(leaves.length!==2||leaves.some(e=>incident[other(e,split)].length!==1))return
	const body=[entry,back,end,...leaves]
	const nodes=new Set(body.flatMap(ends))
	if(nodes.size!==body.length+1||[...nodes].some(i=>g.nodes[i].masses.length||i!==start&&V(i)>=V(start)))return
	if(!entry.lineIds.some(i=>free(i)&&[entry,back,end].every(e=>ink(i).includes(e))&&leaves.every(e=>e.lineIds.includes(i))&&leaves.some(e=>ink(i).includes(e))))return
	return body
}

function branch(args){
	const {ctx,incident,ink,valid,U,V,s,h,start,tip,path,tail,owned}=args
	const {g,r,rows}=ctx
	if(incident[tip].length!==1)return
	const support=[],levels=[],extra=[]
	const labels=e=>[...new Set(e.lineIds.filter(i=>rows.has(i)&&ink(i).includes(e)).map(i=>rows.get(i)))]
	for(const v of path.vertices){
		const sides=incident[v].filter(e=>!tail.includes(e))
		if(!sides.length&&v!==start)continue
		const pair=sides.filter(e=>labels(e).length)
		if(pair.length!==2||v!==start&&sides.length!==2)return
		const [level]=labels(pair[0])
		if(!level.startsWith(s.staff+'/')||pair.some(e=>labels(e).length!==1||labels(e)[0]!==level||path.vertices.includes(other(e,v))))return
		if(!pair.some(e=>U(other(e,v))<U(v))||!pair.some(e=>U(other(e,v))>U(v)))return
		if(levels.length&&Number(level.split('/')[1])!==Number(levels.at(-1).split('/')[1])+1)return
		levels.push(level)
		support.push(...pair)
		extra.push(...sides.filter(e=>!pair.includes(e)))
	}
	if(levels.length<2||extra.length>1)return
	const body=[...tail],masses=[],runs=[]
	let shared
	if(extra.length){
		const arms=tree(args,extra[0])
		if(!arms||arms.some(e=>labels(e).length))return
		body.push(...arms)
	}else{
		// The mass and tail meet via a sampled row. Do not assign
		// the intervening row segment exclusively to the symbol.
		const arm=support.find(e=>ends(e).includes(start)&&U(other(e,start))<U(start))
		const end=other(arm,start)
		if(g.nodes[end].masses.length!==1)return
		const m=g.masses[g.nodes[end].masses[0]]
		if(m.nodes.length!==2||m.holes||m.faces.length||m.nodes.some(v=>incident[v].length!==1))return
		if(!m.runs.some(([y,a,b])=>Math.round(h.y)===y&&a<=Math.round(h.x)&&Math.round(h.x)<=b))return
		const exit=m.nodes.find(v=>v!==end),next=incident[exit][0]
		if(!(U(other(next,exit))<U(exit)&&U(exit)<U(end)&&U(end)<U(start)))return
		if(labels(next).length!==1||labels(next)[0]!==levels[0])return
		const onward=support.find(e=>e!==arm&&ends(e).includes(start))
		if(!arm.lineIds.some(i=>rows.get(i)===levels[0]&&ink(i).includes(arm)&&ink(i).includes(onward)))return
		if(owned.has(arm.id)||r.symbols.some(t=>t.masses?.includes(m.id))||r.signals.some(t=>t.items?.some(z=>z.kind==='masă'&&z.id===m.id)))return
		masses.push(m.id)
		support.push(next)
		shared={edge:arm.id,row:levels[0],mass:m.id}
		runs.push(...m.runs.map(([y,x,z])=>({a:end,b:exit,points:[[x,y],[z,y]]})))
		if(!valid([...runs,arm,...tail]))return
	}
	if(body.some(e=>owned.has(e.id))||!valid(body)||!valid([...body,...runs,...support]))return
	return {fork:start,tip,edges:ids(body),support:ids(support),masses,levels,shared:shared||null}
}
function branches(ctx,im){
	return openForks(ctx,im,branch)
}
module.exports={branches}
