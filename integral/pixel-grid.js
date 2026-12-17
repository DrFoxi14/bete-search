'use strict'
function gcd(a,b){
	while(b)[a,b]=[b,a%b]
	return a
}
// Every ink/paper transition must be on a block boundary in both axes.
// The largest common grid is unique and the original bitmap is retained.
function grid(im){
	const {width:w,height:h,v}=im
	let factor=gcd(w,h),transition=false
	for(let y=0;y<h&&factor>1;y++)for(let x=0;x<w&&factor>1;x++){
		const k=x+y*w
		if(x&&v[k]!==v[k-1]){factor=gcd(factor,x);transition=true}
		if(y&&v[k]!==v[k-w]){factor=gcd(factor,y);transition=true}
	}
	if(factor===1||!transition)return {image:im,factor:1}
	const width=w/factor,height=h/factor,out=new Uint8Array(width*height)
	for(let j=0;j<h;j++)for(let i=0;i<w;i++){
		const k=Math.floor(j/factor)*width+Math.floor(i/factor),ink=v[i+j*w]
		if(!(i%factor||j%factor))out[k]=ink
		else if(out[k]!==ink)throw Error('Non-reversible pixel grid')
	}
	return {factor,image:{width,height,v:out}}
}
module.exports={grid}
