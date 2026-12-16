'use strict'
const {massForks}=require('./rest-mass-fork')
const {terminalSample}=require('./terminal-sample')
const ends=e=>[e.a,e.b]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)

function terminal({ctx,incident,ink,valid,U,V,s,m,inside,fork,tip,arms,near,tail,path,labels,owned}){
	const {g}=ctx
	if(incident[tip].length!==1||arms.length!==1||near.length!==2||m.holes||m.faces.length)return
	const [arm]=arms,back=near.find(e=>e!==arm)
	if(!ends(arm).includes(fork)||!ends(back).includes(fork))return
	const leaf=ends(arm).find(i=>!inside(i)),root=ends(back).find(i=>i!==fork)
	if(root==null||incident[leaf].length!==1||incident[root].length!==1||g.nodes[leaf].masses.length)return
	if(!(U(g.nodes[root])<U(g.nodes[fork])&&U(g.nodes[fork])<U(g.nodes[leaf])&&V(g.nodes[root])<V(g.nodes[fork])))return
	const body=[...near,...tail]
	if(body.some(e=>owned.has(e.id)||labels(e).length)||!s.lineIds.some(i=>body.every(e=>ink(i).includes(e))))return
	const levels=[],support=[]
	for(const v of path.vertices.slice(1,-1)){
		const sides=incident[v].filter(e=>!tail.includes(e))
		if(!sides.length)continue
		if(sides.length!==2)return
		const [level]=labels(sides[0])
		if(!level?.startsWith(s.staff+'/')||sides.some(e=>labels(e).length!==1||labels(e)[0]!==level))return
		const reach=sides.map(e=>ends(e).find(i=>i!==v))
		if(reach.some(i=>i==null||path.vertices.includes(i)||inside(i)))return
		if(!reach.some(i=>U(g.nodes[i])<U(g.nodes[v]))||!reach.some(i=>U(g.nodes[i])>U(g.nodes[v])))return
		if(levels.length&&Number(level.split('/')[1])!==Number(levels.at(-1).split('/')[1])+1)return
		levels.push(level)
		support.push(...sides)
	}
	if(levels.length<2)return
	const [last]=incident[tip],sample=terminalSample(last,g.nodes,tip)
	if(!sample)return
	const runs=m.runs.map(([y,x,z])=>({a:root,b:fork,points:[[x,y],[z,y]]}))
	const connected=[...body.map(e=>e===last?sample:e),...runs]
	if(!valid(connected)||!valid([...connected,...support]))return
	return {fork,tip,terminalEdge:last.id,edges:ids(body),support:ids(support),masses:[m.id],levels}
}
function terminals(ctx,im){
	return massForks(ctx,im,terminal)
}
module.exports={terminals}
