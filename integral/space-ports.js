'use strict'
// A common path must stay inside the mass and its observed contacts.
// Ink from an adjacent stem or the rest of the staff cannot bridge a gap.
function component(h,m,ports,im){
	const w=im.width,allowed=new Set()
	for(const [y,x,z] of m.runs)for(let i=x;i<=z;i++)allowed.add(y*w+i)
	for(const [x,y] of ports)allowed.add(y*w+x)
	const start=Math.round(h.x)+w*Math.round(h.y)
	if(!allowed.has(start)||!im.v[start])return false
	const seen=new Set([start])
	for(const p of seen)for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
		if(p%w+i<0||p%w+i>=w)continue
		const q=p+i+j*w
		if(allowed.has(q)&&im.v[q])seen.add(q)
	}
	return seen.size===allowed.size
}
function bracket(h,m,g,contacts,im){
	if(contacts.length!==2||contacts[0].row+1!==contacts[1].row)return
	const ids=contacts.flatMap(c=>c.nodes)
	if(new Set(ids).size!==4)return
	const ports=ids.map(i=>g.nodes[i].pixels)
	if(!component(h,m,ports.flat(),im))return
	return {ports}
}
function single(t,index,cuts,contacts){
	if(contacts.length!==1)return
	const [c]=contacts,site=2*c.row
	if(!t.indices.includes(site)||!t.indices.includes(index))return
	if(!t.indices.every(i=>i===site||i===site-1||i===site+1))return
	const facing=index>site?0:1
	if(!cuts[facing])return
	return {facing,site}
}
module.exports={bracket,single,component}
