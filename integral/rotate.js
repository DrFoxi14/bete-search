'use strict'
const {execFileSync}=require('child_process')
const fs=require('fs')
const assert=require('assert/strict')
const {decodeGray}=require('../tools/muscima/png')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const results=[]
for(const p of pages){
	const {width:w,height:h,v}=decodeGray('data/muscima-pp/images/'+p+'.png')
	const a=require('../data/int-results/'+p+'.json')
	assert.equal(a.flip,0,'V1 evaluation expects the original scan axes')
	const order=o=>o.groups.flatMap(g=>g.paths)
	const stable=a.lines.map(l=>new Array((l.length-1)/2).fill(true))
	for(let turn=1;turn<=3;turn++){
		const rotated=Buffer.alloc(v.length)
		const dims=turn===2?[w,h]:[h,w]
		for(let y=0;y<h;y++) for(let x=0;x<w;x++){
			const k=turn===1?x*h+h-1-y:turn===2?v.length-1-(y*w+x):(w-1-x)*h+y
			rotated[k]=v[y*w+x]
		}
		const b=JSON.parse(execFileSync('./data/integral',dims,{input:rotated,maxBuffer:v.length*16}))
		assert.equal(a.components,b.components)
		assert.equal(a.holes,b.holes)
		const row={page:p,degrees:90*turn,original:a.lines.length,rotated:b.lines.length,identical:0,changed:0}
		if(a.groups&&b.groups&&a.lines.length===b.lines.length&&b.flip===turn%2){
			const ids=order(b)
			if(turn!==3)ids.reverse()
			order(a).forEach((id,i)=>{
				const l=a.lines[id],other=b.lines[ids[i]]
				const n=(other.length-1)/2
				const origin=turn===1?other[0]:w-other[0]-n
				const end=Math.max(l[0]+(l.length-1)/2,origin+n)
				for(let x=Math.min(l[0],origin);x<end;x++){
					const offset=x-l[0],j=1+2*offset
					const k=1+2*(turn===1?x-origin:n-1-(x-origin))
					const low=turn===3?other[k]:h-1-other[k+1]
					const high=turn===3?other[k+1]:h-1-other[k]
					if(j>=1&&j<l.length&&k>=1&&k<other.length&&l[j]===low&&l[j+1]===high)row.identical++
					else{
						row.changed++
						if(offset>=0&&offset<stable[id].length)stable[id][offset]=false
					}
				}
			})
		}else{
			for(const s of stable)s.fill(false)
			row.changed=null
		}
		results.push(row)
	}
	fs.writeFileSync('data/int-results/'+p+'.stable.json',JSON.stringify(stable.map(s=>s.map(Number).join(''))))
}
fs.writeFileSync('data/int-results/rotation.json',JSON.stringify(results,null,'\t'))
for(const angle of [90,180,270]){
	const rows=results.filter(r=>r.degrees===angle)
	console.log(angle,rows.reduce((sum,r)=>[sum[0]+r.identical,sum[1]+r.changed,sum[2]+Number(r.changed!==null)],[0,0,0]))
}
