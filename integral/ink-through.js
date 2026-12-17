'use strict'
const {cuts}=require('./ink-forks')
// Restrict traversal to the portion of the page under review. Retain all
// through paths. A port records ink continuing across an open boundary.
function through(im,frame,lo,hi,top,bottom){
	const {width:w,height:h,v}=im,{d,n}=frame
	const corner=(u,f)=>[0,1].map(i=>u*d[i]+f(u)*n[i])
	const box=[corner(lo,top),corner(hi,top),corner(lo,bottom),corner(hi,bottom)]
	const bounds=i=>[Math.floor(Math.min(...box.map(q=>q[i]))),Math.ceil(Math.max(...box.map(q=>q[i])))]
	const [x0,x1]=bounds(0),[y0,y1]=bounds(1),map=new Map(),out=[]
	const dot=(x,y,a)=>x*a[0]+y*a[1]
	for(let y=Math.max(0,y0);y<=Math.min(h-1,y1);y++)for(let x=Math.max(0,x0);x<=Math.min(w-1,x1);x++){
		const k=x+y*w
		if(!v[k])continue
		const u=dot(x,y,d),b=dot(x,y,n)
		if(lo<u&&u<hi&&top(u)<b&&b<bottom(u))map.set(k,{k,u,b,next:[],ports:new Set()})
	}
	for(const t of map.values()){
		const x=t.k%w,y=Math.floor(t.k/w)
		for(let i=Math.max(x-1,0);i<=Math.min(x+1,w-1);i++)for(let j=Math.max(y-1,0);j<=Math.min(y+1,h-1);j++){
			const k=i+j*w
			if(!v[k]||t.k===k)continue
			if(map.has(k))t.next.push(k)
			else{
				const u=dot(i,j,d)
				t.ports.add(u<=lo?'left':u>=hi?'right':'cross')
			}
		}
	}
	const neighbors=k=>map.get(k).next,seen=new Set()
	for(const t of map.values()){
		if(seen.has(t.k))continue
		const keys=new Set([t.k]),ports=new Set()
		for(const k of keys){
			seen.add(k)
			for(const j of neighbors(k))keys.add(j)
			for(const a of map.get(k).ports)ports.add(a)
		}
		if(!ports.has('left')||!ports.has('right')||ports.has('cross'))continue
		const points=[...keys].map(k=>map.get(k))
		const profile=cuts(points,neighbors)
		for(const [i,first] of profile.entries()){
			if(first.before!==3||first.after!==1)continue
			const last=profile.slice(i+1).find(t=>t.before===1&&t.after===2)
			if(!last)continue
			// Inspect the whole prefix immediately before the next change.
			const edge=map.get(profile[i+1].from).u
			const prefix=new Set(points.filter(p=>p.u<edge).map(p=>p.k)),arms=[]
			for(const k of prefix){
				const part=new Set([k])
				for(const j of part){
					prefix.delete(j)
					for(const a of neighbors(j))if(prefix.has(a))part.add(a)
				}
				const branch=[...part].map(j=>map.get(j))
				if(branch.some(p=>p.ports.has('left')))continue
				if(!branch.some(p=>p.u!==branch[0].u))continue
				arms.push(branch.sort((a,b)=>a.u-b.u||a.k-b.k)[0].k)
			}
			const ordered=profile.findLastIndex(t=>t.before>1)<profile.findIndex(t=>t.after>1)
			if(arms.length===2)out.push({arms,keys,first,last,ordered})
		}
	}
	return out
}
module.exports={through}
