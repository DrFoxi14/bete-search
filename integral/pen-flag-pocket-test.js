'use strict'
const assert=require('node:assert/strict')
const {enclosed,candidates}=require('./pen-flag-pocket')
let cases=0
for(const w of [1,3,7])for(const h of [1,4])for(const lean of [-1,0,1]){
	const width=w+2*h+9,im={width,height:h+4,v:new Uint8Array(width*(h+4))}
	const m={id:0,x:3,y:2,runs:[],faces:[0]},f={runs:[],boundary:{edges:[],masses:[0]}}
	for(let y=1;y<=h+2;y++){
		const left=h+4+lean*(y-1),right=left+w-1
		if(y===1||y===h+2)m.runs.push([y,left-1,right+1])
		else{
			f.runs.push([y,left,right])
			m.runs.push([y,left-1,left-1],[y,right+1,right+1])
		}
	}
	for(const [y,a,b] of m.runs)for(let x=a;x<=b;x++)im.v[y*width+x]=1
	if(w===1&&h>1&&lean){
		// Diagonal contact alone does not connect paper under four-neighbour adjacency.
		assert(!enclosed(m,f,im))
		cases++
		continue
	}
	assert(enclosed(m,f,im))
	const flag={kind:'steag-ambiguu',heads:[0],stems:[0],flags:1,items:[{kind:'masă',id:1}]}
	const input={res:{graph:{masses:[m],faces:[f]}},relations:{heads:[{id:0,x:m.x,y:m.y,hollow:true,stems:[0]}],
		stems:[{id:0,heads:[0],beams:[]}],signals:[flag]}}
	assert.equal(candidates(input,im).length,1)
	flag.items[0].id=0
	assert.deepEqual(candidates(input,im),[])
	flag.items[0].id=1
	flag.stems.push(1)
	assert.deepEqual(candidates(input,im),[])
	flag.stems.pop()
	const [y,x]=f.runs[0]
	im.v[y*width+x-1]=0
	assert.deepEqual(candidates(input,im),[])
	cases++
}
console.log({cases})
