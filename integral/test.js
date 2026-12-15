'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const ROOT='data/muscima-pp'
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const annotations=p=>ROOT+'/mung/v2.0/data/annotations/'+p+'.xml'
const short=p=>p.replace('CVC-MUSCIMA_','').replace('_D-ideal','')
const review=[]
const {parse}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const summary=[]
function hit(l,g,x){
	if(x<g.left||x>=g.left+g.w)return false
	const i=1+2*(x-l[0])
	if(i<1||i>=l.length)return false
	for(let y=Math.max(l[i],g.top);y<=Math.min(g.top+g.h-1,l[i+1]);y++)
		if(g.mask[(y-g.top)*g.w+x-g.left])return true
	return false
}
for(const p of pages){
	const {flip,lines,groups,components,holes,mandatory}=require('../data/int-results/'+p+'.json')
	const {nodes}=parse(annotations(p))
	const im=decodeGray(ROOT+'/images/'+p+'.png')
	const gt=nodes.filter(x=>x.cls==='staffLine').sort((a,b)=>a.top-b.top)
	const staffs=nodes.filter(x=>x.cls==='staff')
	const bars=nodes.filter(x=>x.cls==='barline')
	const seen=new Set(),strict=new Set(),single=new Set(),crossings=[]
	assert.equal(flip,0,'Evaluation expects original V1 axes')
	const hits=lines.map(l=>{
		for(let i=1,x=l[0];i<l.length;i+=2,x++){
			if(i>1)assert(l[i]<=l[i-1]+1&&l[i+1]>=l[i-2]-1)
			for(let y=l[i];y<=l[i+1];y++)assert(im.v[y*im.width+x])
		}
		return gt.map(g=>{
			let count=0
			for(let x=g.left;x<g.left+g.w;x++) if(hit(l,g,x))count++
			return count
		})
	})
	const best=hits.map(row=>{
		const max=Math.max(...row)
		assert(max>0&&row.filter(x=>x===max).length===1,'Ambiguous evaluation match')
		return row.indexOf(max)
	})
	assert.equal(new Set(best).size,lines.length,'Duplicate reference line')
	const correct=(groups||[]).filter(s=>staffs.some(g=>s.paths.every((i,j)=>g.out.includes(gt[best[i]].id)&&(!j||best[i]===best[s.paths[j-1]]+1))))
	const counts=hits.map((r,i)=>r[best[i]])
	const row={page:short(p),components,holes,lines:lines.length,reference:gt.length,distinct:new Set(best).size,groups:correct.length,staves:staffs.length,
		touched:counts.reduce((a,b)=>a+b,0),width:gt.reduce((a,b)=>a+b.w,0),worst:Math.min(...counts.map((n,i)=>n/gt[best[i]].w)),
		contacts:0,overlap:0,bars:bars.length,covered:0,strict:0,strictZones:0,single:0,exact:counts.filter((n,i)=>n===gt[best[i]].w).length}
	for(const {paths,contacts} of groups||[]) for(const [a,b] of contacts)
		for(const g of bars) for(let x=a;x<=b;x++) if(hit(lines[paths[0]],g,x))single.add(g.id)
	for(const {paths,crossings:zones} of groups||[]) for(const [a,b] of zones){
		row.contacts++
		const matches=bars.filter(g=>{
			for(let x=a;x<=b;x++) if(paths.some(i=>hit(lines[i],g,x)))return true
			return false
		})
		const full=matches.filter(g=>paths.slice(1).every((id,j)=>{
			const l=lines[id],other=lines[paths[j]]
			for(let x=a;x<=b;x++) if(l[1+2*(x-l[0])]===other[1+2*(x-other[0])]&&hit(l,g,x))return true
			return false
		}))
		if(full.length)row.strictZones++
		for(const g of full)strict.add(g.id)
		const bounds=paths.flatMap(id=>lines[id].slice(1+2*(a-lines[id][0]),3+2*(b-lines[id][0])))
		crossings.push([a,b,Math.min(...bounds),Math.max(...bounds),full.length?2:matches.length?1:0])
		if(matches.length)row.overlap++
		for(const g of matches)seen.add(g.id)
	}
	row.covered=seen.size
	row.strict=strict.size
	row.single=single.size
	const stable=require('../data/int-results/'+p+'.stable.json')
	row.unstable=0
	row.optionalStable=0
	const selected=new Set(),fixed=new Set()
	row.stableOutside=0
	row.stableTouched=0
	row.visible=0
	row.complete=0
	const traces=lines.map((l,i)=>{
		const offsets=[]
		for(let x=l[0];1+2*(x-l[0])<l.length;x++){
			const touches=hit(l,gt[best[i]],x)
			const key=x*im.height+l[1+2*(x-l[0])]
			selected.add(key)
			if(mandatory[i][x-l[0]]==='1')fixed.add(key)
			else if(stable[i][x-l[0]]==='1')row.optionalStable++
			if(!touches)offsets.push(x)
			if(stable[i][x-l[0]]!=='1')row.unstable++
			else if(!touches)row.stableOutside++
			else row.stableTouched++
		}
		const missed=[],g=gt[best[i]]
		for(let x=g.left;x<g.left+g.w;x++){
			const touches=hit(l,g,x)
			let visible=false
			for(let y=0;y<g.h;y++) if(g.mask[y*g.w+x-g.left]){
				visible=true
				if(!touches)missed.push([x,y+g.top])
			}
			if(visible)row.visible++
		}
		if(!missed.length)row.complete++
		return {l,offsets,missed,stable:stable[i],fixed:mandatory[i]}
	})
	row.selected=selected.size
	row.fixed=fixed.size
	const png=fs.readFileSync(ROOT+'/images/'+p+'.png').toString('base64')
	review.push({row,traces,png,crossings})
	summary.push(row)
}
const sum=Object.fromEntries(Object.keys(summary[0]).slice(1).map(k=>[k,k==='worst'?Math.min(...summary.map(r=>r[k])):summary.reduce((a,b)=>a+b[k],0)]))
console.table(summary)
console.log(sum)
fs.writeFileSync('data/int-results/summary.json',JSON.stringify({sum,summary},null,'\t'))

fs.writeFileSync('data/int-results/review.html',fs.readFileSync('integral/review.html','utf8').replace('/*DATA*/',()=>JSON.stringify(review)))
