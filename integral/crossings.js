'use strict'
function intersection(a,b,c,d){
	const vx=b[0]-a[0],vy=b[1]-a[1],wx=d[0]-c[0],wy=d[1]-c[1]
	const qx=c[0]-a[0],qy=c[1]-a[1],det=vx*wy-vy*wx
	if(!det)return null
	const t=(qx*wy-qy*wx)/det,u=(qx*vy-qy*vx)/det
	if(t<0||t>1||u<0||u>1)return null
	return [Math.round(a[0]+t*vx),Math.round(a[1]+t*vy)]
}
module.exports=function crossings({relations:r,res},im){
	const byId=new Map(res.lines.map(l=>[l.id,l]))
	const reserved=new Set([...r.stems,...r.beams,...r.barlines,...r.staves.flatMap(t=>t.rows)].flatMap(t=>t.lineIds))
	const {shape,meets}=geometry(im)
	const anchors=r.stems.filter(s=>byId.has(s.lineId)).map(s=>({s,...shape(byId.get(s.lineId).points)}))
	const hypotheses=[]
	for(const l of res.lines)if(!reserved.has(l.id)){
		const a=shape(l.points)
		const touched=anchors.filter(b=>meets(a,b)).map(o=>o.s)
		if(touched.filter(s=>s.heads.length).length<2)continue
		const groups=r.beams.filter(b=>touched.every(s=>b.stems.includes(s.id)))
		hypotheses.push({line:l.id,ids:touched.map(t=>t.id),groups:groups.map(b=>b.id)})
	}
	return hypotheses
}
function geometry(im){
	const box=pts=>[0,1].flatMap(k=>[Math.min(...pts.map(q=>q[k])),Math.max(...pts.map(q=>q[k]))])
	function meets(a,b){
		const [x,X,y,Y]=a.box,[u,U,v,V]=b.box
		if(X<u||U<x||Y<v||V<y)return false
		for(let i=1;i<a.pts.length;i++){
			const p=a.pts[i-1],q=a.pts[i]
			if(Math.max(p[0],q[0])<u||Math.min(p[0],q[0])>U||Math.max(p[1],q[1])<v||Math.min(p[1],q[1])>V)continue
			for(let j=1;j<b.pts.length;j++){
				const z=intersection(p,q,b.pts[j-1],b.pts[j])
				if(z&&im.v[z[1]*im.width+z[0]])return true
			}
		}
		return false
	}
	const shape=pts=>({pts,box:box(pts)})
	return {shape,meets}
}
module.exports.geometry=geometry
