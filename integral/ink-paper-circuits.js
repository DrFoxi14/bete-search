'use strict'
// A side is 4 * paper pixel + outward direction (N,E,S,W).
// Follow the same paper quadrant at a diagonal contact. This is the
// 4-paper / 8-ink convention, including multiple circuits per face.
function circuits(g,im){
	const {width:w,height:h,v}=im
	const step=[-w,1,w,-1],seen=new Uint8Array(v.length)
	function walk(start,dir){
		let k=start,d=dir,turn=0
		const sides=[]
		do{
			if(!v[k+step[d]]||v[k]||(seen[k]&(1<<d)))throw Error('Broken paper circuit')
			seen[k]|=1<<d
			sides.push(4*k+d)
			const forward=(d+1)%4,next=k+step[forward]
			if(v[next]){
				d=forward
				turn++
			}else if(!v[next+step[d]]){
				k=next+step[d]
				d=(d+3)%4
				turn--
			}else k=next
			if(k<w||k>=w*(h-1)||k%w===0||k%w===w-1)throw Error('Open paper face')
		}while(k!==start||d!==dir)
		if(Math.abs(turn)!==4)throw Error('Invalid circuit winding')
		return {outer:turn>0,sides}
	}
	return g.faces.map(f=>{
		const loops=[]
		// Each closed contour has at least one west or east side.
		for(const [y,x,z] of f.runs){
			if(x<=0||z>=w-1||y<=0||y>=h-1)throw Error('Exterior paper')
			const a=y*w+x,b=y*w+z
			if(!(seen[a]&8))loops.push(walk(a,3))
			if(!(seen[b]&2))loops.push(walk(b,1))
		}
		if(loops.filter(t=>t.outer).length!==1)throw Error('Ambiguous outer boundary')
		return {face:f.id,loops}
	})
}
function rim(loop,w){
	const step=[-w,1,w,-1]
	return loop.sides.map(s=>Math.floor(s/4)+step[s%4])
}
// Store a start side and the ordered outward directions. The original
// raster determines straight moves and the two possible turns exactly.
function encode(g,im){
	return circuits(g,im).map(({face,loops})=>({face,loops:loops.map(({outer,sides})=>({
		outer,start:Math.floor(sides[0]/4),directions:sides.map(s=>s%4).join('')
	}))}))
}
function decode({start,directions,outer},w){
	const step=[-w,1,w,-1],sides=[]
	let k=start
	for(let i=0;i<directions.length;i++){
		const d=Number(directions[i]),next=Number(directions[(i+1)%directions.length])
		sides.push(4*k+d)
		if(next===d)k+=step[(d+1)%4]
		else if(next===(d+3)%4)k+=step[d]+step[(d+1)%4]
		else if(next!==(d+1)%4)throw Error('Invalid circuit turn')
	}
	if(!sides.length||k!==start)throw Error('Unclosed circuit')
	return {outer,sides}
}
module.exports={circuits,rim,encode,decode}
