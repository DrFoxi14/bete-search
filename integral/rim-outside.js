'use strict'
const {carriers}=require('./rim-carrier')

// The outside row must separate the entire circuit from every other staff.
// Both the attached arms and the intervening trace straddle the hollow.
function outside({g,r,free},incident,ink,U,V,f,vertices,external){
	if(external.length!==2)return
	const leaf=e=>[e.a,e.b].every(v=>incident[v].length===1&&!g.nodes[v].masses.length)
	const spans=points=>points.some(p=>U(p)<U(f))&&points.some(p=>U(p)>U(f))
	const arms=external.flatMap(e=>[e.a,e.b].filter(v=>!vertices.has(v)))
	if(arms.length!==2||!arms.every(v=>incident[v].length===1)||!spans(arms.map(v=>g.nodes[v])))return
	const shared=external[0].lineIds.filter(i=>free(i)&&external.every(e=>ink(i).includes(e))&&ink(i).some(e=>vertices.has(e.a)&&vertices.has(e.b)))
	if(shared.length!==1)return
	const points=[...vertices,...arms].map(v=>g.nodes[v])
	const rows=r.staves.flatMap(s=>s.rows.map(l=>({id:s.id,at:p=>l.a+l.b*U(p)})))
	const outer=rows.filter(l=>points.every(p=>rows.every(t=>t===l||(l.at(p)-V(p))*(t.at(p)-l.at(p))>0)))
	if(outer.length!==1)return
	const [row]=outer,sign=Math.sign(row.at(f)-V(f))
	if(!sign||!points.every(p=>sign*(row.at(p)-V(p))>0))return
	const edge=Math.max(...points.map(p=>sign*V(p)))
	const between=g.edges.filter(e=>leaf(e)&&spans([g.nodes[e.a],g.nodes[e.b]])&&
		e.points.every(([x,y])=>sign*V({x,y})>edge&&sign*(row.at({x,y})-V({x,y}))>0))
	if(!between.length||between.some(e=>!e.lineIds.some(i=>free(i)&&ink(i).includes(e))))return
	return {staff:row.id,between}
}
function outsideRims(ctx,im){
	return carriers(ctx,im,false,outside)
}
module.exports={outsideRims}
