'use strict'
const fs=require('fs')
const {index}=require('./cross-index')
const {terminals}=require('./bridge-closure')
const {includeStem}=require('./group-members')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const junctions=process.argv.includes('--junctions')
const detached=junctions||process.argv.includes('--detached')
const stage=junctions?'junctions':detached?'detached':'loops'
const previous=junctions?'detached':detached?'loops':'pairs'
const dir='data/int-results/integral-'+stage
fs.mkdirSync(dir,{recursive:true})
for(const p of pages){
	const input=require('../data/int-results/integral-'+previous+'/'+p+'.json')
	const {relations:r,res}=input
	const im=decodeGray('data/muscima-pp/images/'+p+'.png')
	const changes=detached?[]:require('./common-edge')(input)
	for(const z of changes)r.beams.find(b=>b.id===z.beamId).lineIds.push(z.line)
	const {candidates,resolve}=require('./detached')
	const groups=junctions?require('./junctions').junctions(input,im):detached?resolve(candidates(input)):require('./loops').loops(input,im)
	for(const z of groups){
		if(z.pending){
			changes.push(z)
			continue
		}
		if(detached&&!im.v[z.xy[1]*im.width+z.xy[0]])throw Error('Missing source ink')

		const l=res.lines.find(l=>l.id===z.line)
		const id=1+Math.max(-1,...r.stems.map(s=>s.id))
		const stem={id,lineId:l.id,lineIds:[l.id],staff:z.staff,heads:[],beams:[],beamCount:0,alternatives:[],hypothesis:true,...l.seg}
		if(z.group!==undefined){
			const beam=r.beams.find(b=>b.id===z.group)
			beam.stems.push(id)
			stem.beams.push(beam.id)
			stem.beamCount=stem.beams.length
			r.links.beamStem.push({stemId:id,beamId:beam.id,hypothesis:true})
		}
		r.stems.push(stem)
		for(const {xy,ring} of z.heads||[z]){
			const head=1+Math.max(-1,...r.heads.map(h=>h.id))
			const [x,y]=xy
			r.heads.push({id:head,x,y,size:[0,0],staff:z.staff,stems:[id],alternatives:[{fill:'unresolved'}],hypothesis:true})
			const link={stemId:id,headId:head,hypothesis:true}
			if(detached)link.contact=z.contact
			r.links.headStem.push(link)
			stem.heads.push(head)
			changes.push(detached?{...z,id,head}:{id,head,xy,ring,staff:z.staff,cuts:z.cuts,line:z.line,chord:z.heads.length>1})
		}
		if(z.group!==undefined)includeStem(r,r.beams.find(b=>b.id===z.group),id)
	}
	if(stage==='detached')for(const terminal of terminals(index(input),im)){
		const s=r.stems.find(t=>t.id===terminal.stem),b=r.beams.find(t=>t.id===terminal.beam)
		b.stems.push(s.id)
		s.beams.push(b.id)
		s.beamCount=s.beams.length
		r.links.beamStem.push({stemId:s.id,beamId:b.id,hypothesis:true})
		includeStem(r,b,s.id)
		changes.push({terminal})
	}
	fs.writeFileSync(dir+'/'+p+'.json',JSON.stringify(input))
	fs.writeFileSync(dir+'/'+p+'.changes.json',JSON.stringify(changes))
	fs.copyFileSync('data/int-results/integral-'+previous+'/'+p+'.meta.json',dir+'/'+p+'.meta.json')
}
