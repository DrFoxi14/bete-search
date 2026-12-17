'use strict'
// Count connected components in the two open halves of an ink island.
// Only cuts between distinct projection values are considered.
function sweep(points,neighbors){
	const parent=new Map(),counts=[]
	let count=0
	function root(i){
		while(parent.get(i)!==i)i=parent.get(i)
		return i
	}
	for(const {k} of points){
		parent.set(k,k)
		count++
		for(const j of neighbors(k)){
			if(!parent.has(j))continue
			const a=root(k),b=root(j)
			if(a===b)continue
			parent.set(b,a)
			count--
		}
		counts.push(count)
	}
	return counts
}
function cuts(points,neighbors){
	const a=points.slice().sort((x,y)=>x.u-y.u||x.k-y.k)
	const left=sweep(a,neighbors),right=sweep(a.slice().reverse(),neighbors).reverse()
	const out=[]
	for(let i=1;i<a.length;i++){
		if(a[i-1].u===a[i].u)continue
		const before=left[i-1],after=right[i]
		if(out.at(-1)?.before===before&&out.at(-1).after===after)continue
		out.push({before,after,from:a[i-1].k,to:a[i].k})
	}
	return out
}
// Euler characteristic for 8-connected ink and 4-connected paper.
// Each face contributes four sides before shared sides are identified.
function holes(pixels,w){
	const corners=new Set(),ink=new Set(pixels)
	let sides=4*pixels.length
	for(const k of pixels){
		const x=k%w,y=Math.floor(k/w),a=x+y*(w+1)
		for(const j of [a,a+1,a+w+1,a+w+2])corners.add(j)
		if(x&&ink.has(k-1))sides--
		if(ink.has(k-w))sides--
	}
	return 1-corners.size+sides-pixels.length
}
function islands({width:w,height:h,v},{d,n},windows,inventory=[]){
	const seen=new Uint8Array(v.length),found=[]
	function neighbors(k){
		const x=k%w,y=Math.floor(k/w),out=[]
		for(let j=Math.max(0,y-1);j<=Math.min(h-1,y+1);j++)
			for(let i=Math.max(0,x-1);i<=Math.min(w-1,x+1);i++)if(i+j*w!==k)out.push(i+j*w)
		return out
	}
	for(let k=0;k<v.length;k++){
		if(!v[k]||seen[k])continue
		const queue=[k],points=[]
		let lo=Infinity,hi=-Infinity,top=Infinity,bottom=-Infinity
		seen[k]=1
		for(const i of queue){
			const x=i%w,y=Math.floor(i/w),u=x*d[0]+y*d[1],b=x*n[0]+y*n[1]
			lo=Math.min(lo,u)
			hi=Math.max(hi,u)
			top=Math.min(top,b)
			bottom=Math.max(bottom,b)
			points.push({k:i,u})
			for(const j of neighbors(i))if(v[j]&&!seen[j]){
				seen[j]=1
				queue.push(j)
			}
		}
		const bounds={k,lo,hi,top,bottom}
		inventory.push(bounds)
		if(windows.some(f=>f(bounds)))found.push({...bounds,holes:holes(queue,w),cuts:cuts(points,neighbors)})
	}
	return found
}
module.exports={cuts,islands,holes}
