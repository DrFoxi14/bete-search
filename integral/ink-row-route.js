'use strict'
// Search the original ink. A search boundary constrains the witness only.
// The samples of the row and all other ink remain in the image.
function route(im,frame,window,points,ports){
	const {width:w,height:h,v}=im,{d,n}=frame
	const {lo,hi,top,bottom}=window
	const xy=k=>[k%w,Math.floor(k/w)]
	const dot=([x,y],a)=>x*a[0]+y*a[1]
	const index=([x,y])=>{
		const i=Math.round(x),j=Math.round(y)
		if(i<0||j<0||i>=w||j>=h)return null
		const k=i+j*w,p=[i,j],u=dot(p,d),b=dot(p,n)
		return v[k]&&lo<u&&u<hi&&top.a+top.b*u<b&&b<bottom.a+bottom.b*u?k:null
	}
	const seeds=points.map(index)
	if(!seeds.length||seeds.includes(null))return null
	const positions=seeds.map(i=>dot(xy(i),d)),left=Math.min(...positions),right=Math.max(...positions)
	const sides=new Map()
	for(const p of ports){
		const i=index(p)
		if(i===null)continue
		const u=dot(xy(i),d)
		if(u<left||u>right)sides.set(i,u<left?0:1)
	}
	const targets=new Set(seeds),ends=[null,null],queue=[seeds[0]],prev=new Map([[seeds[0],null]])
	for(const k of queue){
		targets.delete(k)
		if(sides.has(k))ends[sides.get(k)]??=k
		if(!targets.size&&!ends.includes(null))break
		const [x,y]=xy(k)
		for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++){
			const a=index([i,j])
			if(a===null||prev.has(a))continue
			prev.set(a,k)
			queue.push(a)
		}
	}
	if(targets.size||ends.includes(null))return null
	const ink=new Set()
	for(let k of [...seeds,...ends])while(k!==null&&!ink.has(k)){
		ink.add(k)
		k=prev.get(k)
	}
	return {seeds,ends,ink:[...ink]}
}
module.exports={route}
