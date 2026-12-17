'use strict'
// Pick a representative walk through original ink. Among minimum-hop
// walks prefer side contacts to corner contacts. No symbol decisions.
function walk(im,start,end){
	const {width:w,height:h,v}=im
	const key=([x,y])=>y*w+x
	const xy=k=>[k%w,Math.floor(k/w)]
	const valid=([x,y])=>x>=0&&x<w&&y>=0&&y<h&&v[y*w+x]
	if(!valid(start)||!valid(end))return null
	const goal=key(end),seen=new Map()
	let front=new Map([[key(start),{cost:0,prev:null}]])
	while(front.size){
		for(const [k,step] of front)seen.set(k,step)
		if(front.has(goal)){
			const points=[]
			for(let k=goal;k!==null;k=seen.get(k).prev)points.push(xy(k))
			return points.reverse()
		}
		const next=new Map()
		for(const [k,step] of front){
			const [x,y]=xy(k)
			for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++){
				const t=j*w+i
				if(seen.has(t)||!valid([i,j]))continue
				const cost=step.cost+Number(i!==x&&j!==y)
				if(!next.has(t)||next.get(t).cost>cost)next.set(t,{cost,prev:k})
			}
		}
		front=next
	}
	return null
}
module.exports={walk}
