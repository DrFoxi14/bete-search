'use strict'
// A path's earliest rank is its ancestor count. Its latest rank is
// the number of paths minus its descendant count minus one.
function fixedGroups(lines){
	const n=lines.length,out=new Map()
	if(n%5)return out
	const before=lines.map(()=>new Set()),after=lines.map(()=>new Set())
	function link(i,j){after[i].add(j);before[j].add(i)}
	for(const [i,a] of lines.entries())for(let j=0;j<i;j++){
		const b=lines[j],start=Math.max(a[0],b[0])
		for(let x=1+2*(start-a[0]),y=1+2*(start-b[0]);x<a.length&&y<b.length;x+=2,y+=2){
			if(a[x+1]<b[y])link(i,j)
			if(b[y+1]<a[x])link(j,i)
		}
	}
	for(const graph of [before,after])for(const [i,s] of graph.entries()){
		for(const j of s){
			if(i===j)return out
			for(const k of graph[j])s.add(k)
		}
	}
	for(let i=0;i<n;i++){
		const first=Math.floor(before[i].size/5),last=Math.floor((n-1-after[i].size)/5)
		if(first===last)out.set(lines[i],first)
	}
	return out
}
module.exports={fixedGroups}
