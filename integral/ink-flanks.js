'use strict'
const {sampled}=require('./anchor-cycle')

// Retain all foreground. Label pixels incident to a sampled path by their
// interpolation cells. Follow each attached component to all its contacts.
function flanks(edge,im){
	const {width:w,height:h,v}=im
	const points=sampled(edge).points
	const carrier=new Map()
	for(const [i,[a,b]] of points.entries()){
		for(const x of new Set([Math.floor(a),Math.ceil(a)]))for(const y of new Set([Math.floor(b),Math.ceil(b)])){
			const k=x+y*w
			if(x<0||x>=w||y<0||y>=h||!v[k])continue
			if(!carrier.has(k))carrier.set(k,new Set())
			carrier.get(k).add(i)
		}
	}
	function neighbors(k){
		const x=k%w,list=[]
		for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
			const j=k+dx+dy*w
			if(j!==k&&x+dx>=0&&x+dx<w&&v[j])list.push(j)
		}
		return list
	}
	const visited=new Set(),out=[]
	for(const k of carrier.keys())for(const start of neighbors(k)){
		if(carrier.has(start)||visited.has(start))continue
		const seen=new Set([start]),contacts=new Set()
		let open=false
		for(const j of seen){
			visited.add(j)
			for(const n of neighbors(j)){
				if(carrier.has(n)){
					for(const i of carrier.get(n))contacts.add(i)
				}else if(visited.has(n)&&!seen.has(n))open=true
				else seen.add(n)
			}
			if(open||contacts.has(0)||contacts.has(points.length-1)){open=true;break}
		}
		if(open)continue
		const pixels=[...seen].map(j=>[j%w,Math.floor(j/w)])
		out.push({pixels,contacts:[...contacts].sort((a,b)=>a-b)})
	}
	return {points,components:out}
}
module.exports={flanks}
