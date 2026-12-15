'use strict'
// Append only to an unambiguous existing component. The beam list and
// the group are redundant representations of the same incidence.
function includeStem(r,b,id){
	const groups=r.beamGroups.filter(g=>g.some(i=>b.stems.includes(i)))
	if(groups.length!==1||!b.stems.includes(id))throw Error('Missing or ambiguous beam group')
	const [group]=groups
	if(group.includes(id))return
	if(r.beamGroups.some(g=>g.includes(id)))throw Error('Competing group')
	const [dx,dy]=r.frame.d
	const position=i=>{
		const s=r.stems.find(t=>t.id===i)
		const h=r.heads.find(t=>t.id===s.heads[0])
		return h.x*dx+h.y*dy
	}
	group.push(id)
	group.sort((a,b)=>position(a)-position(b)||a-b)
}
module.exports={includeStem}
