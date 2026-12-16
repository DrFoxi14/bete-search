'use strict'
// Check the exact four-connected paper component inside eight-connected ink.
function enclosed(f,im){
	if(!f?.runs?.length)return false
	const w=im.width,cells=new Set()
	for(const [y,l,z] of f.runs){
		if(l<=0||z>=w-1||y<=0||y>=im.height-1||l>z)return false
		for(let x=l;x<=z;x++){
			const k=y*w+x
			if(im.v[k]||cells.has(k))return false
			cells.add(k)
		}
	}
	const seen=new Set([cells.values().next().value])
	for(const k of seen)for(const j of [k-1,k+1,k-w,k+w]){
		if(im.v[j])continue
		if(!cells.has(j))return false
		seen.add(j)
	}
	return seen.size===cells.size
}
module.exports={enclosed}
