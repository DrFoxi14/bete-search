'use strict'
// Stay within the frame envelope of the supplied samples. The path is
// an ink witness only. It never writes pixels or joins a gap in white.
function path(im,frame,points,start,end){
	const {width:w,height:h,v}=im,{d,n}=frame
	const dot=([x,y],a)=>x*a[0]+y*a[1]
	const index=([x,y])=>x+y*w
	const xy=k=>[k%w,Math.floor(k/w)]
	let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
	for(const p of points){
		const a=dot(p,d),b=dot(p,n)
		left=Math.min(a,left)
		right=Math.max(a,right)
		top=Math.min(b,top)
		bottom=Math.max(b,bottom)
	}
	function inside(p){
		const [x,y]=p,a=dot(p,d),b=dot(p,n)
		return x>=0&&y>=0&&x<w&&y<h&&v[index(p)]&&left<=a&&a<=right&&top<=b&&b<=bottom
	}
	if(!inside(start)||!inside(end))return null
	const queue=[index(start)],prev=new Map([[index(start),null]])
	for(const k of queue){
		if(k===index(end)){
			const route=[]
			for(let t=k;t!==null;t=prev.get(t))route.push(t)
			return route.reverse()
		}
		const [x,y]=xy(k)
		for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++){
			const p=[i,j],t=index(p)
			if(prev.has(t)||!inside(p))continue
			prev.set(t,k)
			queue.push(t)
		}
	}
	return null
}
module.exports={path}
