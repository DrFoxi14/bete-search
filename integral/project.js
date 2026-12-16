'use strict'
function project(input,{candidates,cycles}){
	const {relations:r,res}=input
	let id=Math.max(-1,...r.heads.map(h=>h.id))
	for(const c of candidates){
		if(!c.stemPath)continue
		const s=r.stems.find(t=>t.id===c.stem)
		const primary=res.lines.find(l=>l.id===s.lineId)
		const [x,y]=c.xy
		const h={id:++id,x,y,size:[0,0],staff:s.staff,stems:[s.id],alternatives:[{fill:'unresolved'}],hypothesis:true}
		r.heads.push(h)
		s.heads.push(id)
		r.links.headStem.push({stemId:s.id,headId:id,hypothesis:true})
		Object.assign(s,primary.seg)
	}
	for(const c of cycles){
		const b=r.beams.find(b=>b.id===c.beam)
		if(!b.lineIds.includes(c.line))b.lineIds.push(c.line)
	}
}
module.exports={project}
if(require.main===module){
	const fs=require('fs')
	const {pages}=require('../data/muscima-pp/splits.json').waves.v1
	const dir='data/int-results/integral-shared'
	fs.mkdirSync(dir,{recursive:true})
	fs.writeFileSync(dir+'/engine.json',JSON.stringify({engine:'Integral + D5 (visual hypotheses only)',src:'integral/shared.cpp'}))
	for(const p of pages){
		fs.copyFileSync('data/muscima-pp/out/D5/'+p+'.meta.json',dir+'/'+p+'.meta.json')
		const input=require('../data/muscima-pp/out/D5/'+p+'.json')
		project(input,{candidates:require('../data/int-results/'+p+'.candidates.json'),cycles:require('../data/int-results/'+p+'.cycles.json')})
		fs.writeFileSync(dir+'/'+p+'.json',JSON.stringify(input))
	}
}
