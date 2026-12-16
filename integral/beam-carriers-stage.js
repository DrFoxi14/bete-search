'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {carriers}=require('./beam-carriers')
const dir='data/int-results/integral-beam-carriers'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-beam-cycles/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	for(const c of carriers(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const beam=r.beams.find(b=>b.id===c.beam),beams=[c.beam,1+Math.max(...r.beams.map(b=>b.id))]
		const stems=r.stems.filter(s=>c.stems.includes(s.id))
		const prior=structuredClone({beam,stems,links:r.links.beamStem.filter(t=>t.beamId===beam.id)})
		for(const s of stems){
			s.beams=beams
			s.beamCount=beams.length
			s.hypothesis=true
		}
		r.links.beamStem=r.links.beamStem.filter(t=>t.beamId!==beam.id)
		const bars=beams.map((id,i)=>{
			for(const stemId of c.stems)r.links.beamStem.push({beamId:id,stemId,contact:'circuit',hypothesis:true})
			const lineId=c.lines[i],pts=ctx.raw.get(lineId).points
			const [x1,y1]=pts[0],[x2,y2]=pts.at(-1)
			return {id,lineId,lineIds:[lineId],edges:c.tracks[i],connectors:c.connectors[i],stems:c.stems,x1,y1,x2,y2,hypothesis:true}
		})
		r.beams.splice(r.beams.indexOf(beam),1,...bars)
		r.signals.push({kind:'grindă-ambiguă',heads:stems.flatMap(s=>s.heads),stems:c.stems,beams,proof:c,prior,
			reservedLines:c.shared,hypothesis:true,note:'Două trasee distincte au eșantioane proprii între fiecare pereche de tije. Ritmul rămâne deschis.'})
		if(c.conflicts.length)r.signals.push({kind:'portativ-ambiguu',stems:c.conflicts,heads:stems.filter(s=>c.conflicts.includes(s.id)).flatMap(s=>s.heads),
			hypothesis:true,note:'Tija și capul au portative diferite. Contactele cu grinzile nu rezolvă contradicția.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
