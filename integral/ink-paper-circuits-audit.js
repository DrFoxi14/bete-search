'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {decode,rim}=require('./ink-paper-circuits')
const totals={pages:0,faces:0,islands:0,sides:0,paper:0}
for(const page of pages){
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const {width:w,height:h,v}=im
	const {paperCircuits}=JSON.parse(fs.readFileSync('data/int-results/score-pen-row-contact/'+page+'.review.json'))
	const g=JSON.parse(fs.readFileSync('data/int-results/integral-opposed-tails/'+page+'.json')).res.graph
	const owner=new Int32Array(v.length),sides=new Uint8Array(v.length)
	for(const f of g.faces)for(const [y,x,z] of f.runs)for(let k=y*w+x;k<=y*w+z;k++){
		if(v[k]||owner[k])throw Error('Overlapping face')
		owner[k]=f.id+1
		totals.paper++
	}
	assert.equal(paperCircuits.length,g.faces.length)
	for(const {face,loops} of paperCircuits){
		assert.equal(loops.filter(t=>t.outer).length,1)
		totals.faces++
		totals.islands+=loops.length-1
		for(const loop of loops){
			const path=decode(loop,w),inks=rim(path,w)
			let area=0
			for(let i=0;i<inks.length;i++){
				const s=path.sides[i],k=Math.floor(s/4),d=s%4
				const a=inks[i],b=inks[(i+1)%inks.length]
				if(!v[a]||owner[k]!==face+1||(sides[k]&(1<<d)))throw Error('Invalid side')
				if(Math.abs(a%w-b%w)>1||Math.abs(Math.floor(a/w)-Math.floor(b/w))>1)throw Error('Disconnected ink')
				if(d===1)area+=k%w+1
				if(d===3)area-=k%w
				sides[k]|=1<<d
				totals.sides++
			}
			assert.equal(area>0,loop.outer)
		}
	}
	// Independent exterior flood on original pixels, with every border as seed.
	const queue=new Int32Array(v.length)
	let size=0
	function visit(k){
		if(v[k]||owner[k]===-1)return
		if(owner[k])throw Error('Exterior counted as interior')
		owner[k]=-1
		queue[size++]=k
	}
	for(let x=0;x<w;x++){visit(x);visit(v.length-w+x)}
	for(let y=0;y<h;y++){visit(y*w);visit(y*w+w-1)}
	for(let i=0;i<size;i++){
		const k=queue[i]
		if(k>=w)visit(k-w)
		if(k+w<v.length)visit(k+w)
		if(k%w)visit(k-1)
		if(k%w<w-1)visit(k+1)
	}
	for(let k=0;k<v.length;k++){
		if(v[k]||owner[k]===-1)continue
		if(!owner[k])throw Error('Unrepresented interior')
		const expected=!!v[k-w]+2*!!v[k+1]+4*!!v[k+w]+8*!!v[k-1]
		if(expected!==sides[k])throw Error('Missing paper boundary')
	}
	totals.pages++
}
console.log(totals)
