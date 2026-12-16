'use strict'
const {singlePath}=require('./chord-path')
const {rims}=require('./chord-rim')

// A face boundary may list incident spurs and staff continuations.
// Keep the full graph. Contract only the single shared head mass, then
// require a unique return path with the candidate shaft edge held out.
function cycle(f,m,u,v,byId){
	if(f.boundary.masses.length!==1||f.boundary.masses[0]!==m.id)return
	const edges=f.boundary.edges.map(i=>byId.get(i))
	const direct=edges.filter(e=>[e.a,e.b].includes(u.id)&&[e.a,e.b].includes(v.id))
	if(direct.length!==1)return
	const route=singlePath(edges.filter(e=>e!==direct[0]).map(e=>({e,
		ends:[e.a,e.b].map(i=>m.nodes.includes(i)?'mass':i)})),v.id,'mass')
	if(!route)return
	const ids=[direct[0].id,...route.route.map(t=>t.e.id)]
	return {...f,boundary:{...f.boundary,edges:ids}}
}
function returns(ctx,im){
	return rims(ctx,im,cycle)
}
module.exports={returns,cycle}
