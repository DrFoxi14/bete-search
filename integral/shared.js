'use strict'
const fs=require('fs')
const {execFileSync}=require('child_process')
const {decodeGray}=require('../tools/muscima/png')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
for(const p of pages){
	const {flip,lines}=require('../data/int-results/'+p+'.json')
	if(flip===null)throw new Error('Unresolved sweep axis for '+p)
	const frozen=require('../data/muscima-pp/out/D5/'+p+'.json')
	const {relations:{stems,beams,barlines,staves},res}=frozen
	const im=decodeGray('data/muscima-pp/images/'+p+'.png')
	const points=[]
	for(const l of lines)for(let i=1,x=l[0];i<l.length;i+=2,x++)points.push(flip?[l[i],x]:[x,l[i]])
	const bridges=require('./cycles')({flip,lines},frozen,im)
	const queries=bridges.flatMap(({first,last,via},i)=>via.map(k=>[i,first,k,last]))
	const claimed=new Set([...beams,...barlines,...staves.flatMap(t=>t.rows)].flatMap(t=>t.lineIds))
	const seeds=new Map()
	for(const [i,s] of stems.entries()){
		if(s.heads.length||!s.headPoint||!s.freePoint)continue
		const extra=s.lineIds.filter(id=>id!==s.lineId&&!claimed.has(id)&&!stems.some(t=>t!==s&&t.lineIds.includes(id)))
		if(extra.length!==1)continue
		const line=res.lines.find(l=>l.id===extra[0])
		if(!line?.points.length)continue
		const xy=line.points[Math.floor(line.points.length/2)].map(Math.round)
		seeds.set(i,{stem:s.id,primitive:line.id,xy,beams:s.beams})
	}
	const requests=Array.from(seeds,([i,t])=>[i,...t.xy,...stems[i].headPoint.map(Math.round)])
	const text=[points.length,...points,stems.length,...stems.map(s=>[...(s.freePoint||[-1,-1]),...(s.headPoint||[-1,-1])].map(Math.round)),requests.length,...requests,...queries].map(t=>Array.isArray(t)?t.join(' '):t).join('\n')
	const out=execFileSync('./data/int-shared',[im.width,im.height,flip],{input:Buffer.concat([im.v,Buffer.from(text)]),maxBuffer:im.v.length*16})
	const rows=out.toString().split('\n').filter(Boolean)
	const candidates=rows.filter(l=>l.startsWith('H ')).map(l=>{
		const [,i,along,across,stemPath,staff]=l.split(' ').map(Number)
		return {...seeds.get(i),along,across,stemPath,staff}
	})
	fs.writeFileSync('data/int-results/'+p+'.candidates.json',JSON.stringify(candidates))
	const cycles=new Map()
	for(const l of rows.filter(l=>l.startsWith('B '))){
		const [,i,mid]=l.split(' ').map(Number)
		const {via,...candidate}=bridges[i]
		if(!cycles.has(i))cycles.set(i,{...candidate,witness:mid})
	}
	fs.writeFileSync('data/int-results/'+p+'.cycles.json',JSON.stringify([...cycles.values()]))
}
