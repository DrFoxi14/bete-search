'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {cycles}=require('./beam-cycles')
const dir='data/int-results/integral-beam-cycles'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-ledger-shift/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	for(const c of cycles(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const beam=r.beams.find(b=>b.id===c.beam),beams=[c.beam,1+Math.max(...r.beams.map(b=>b.id))]
		const stems=r.stems.filter(s=>c.stems.includes(s.id)||s.id===c.retire)
		const head=r.heads.find(h=>h.id===c.head)
		const oldSignals=r.signals.filter(t=>t.beamId===beam.id||t.stems?.includes(c.target))
		const prior=structuredClone({beam,stems,head,signals:oldSignals,
			headStem:r.links.headStem.filter(t=>t.headId===head.id),beamStem:r.links.beamStem.filter(t=>t.beamId===beam.id)})
		r.stems=r.stems.filter(s=>s.id!==c.retire)
		r.signals=r.signals.filter(t=>!oldSignals.includes(t))
		r.links.headStem=r.links.headStem.filter(t=>t.headId!==head.id)
		r.links.headStem.push({headId:head.id,stemId:c.target,contact:'detached',hypothesis:true})
		r.heads[r.heads.indexOf(head)]={id:head.id,staff:c.staff,x:head.x,y:head.y,stems:[c.target],size:[0,0],
			duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]}
		for(const s of r.stems.filter(s=>c.stems.includes(s.id))){
			if(s.id===c.target)s.heads=[head.id]
			s.beams=beams
			s.beamCount=beams.length
			s.hypothesis=true
		}
		r.links.beamStem=r.links.beamStem.filter(t=>t.beamId!==beam.id)
		const a=g.nodes[c.gates[0]],z=g.nodes[c.gates.at(-1)]
		const bars=beams.map((id,i)=>{
			for(const stemId of c.stems)r.links.beamStem.push({beamId:id,stemId,contact:'circuit',hypothesis:true})
			return {id,lineId:c.lines[i][0],lineIds:c.lines[i],edges:c.lanes[i],stems:c.stems,
				x1:a.x,y1:a.y,x2:z.x,y2:z.y,hypothesis:true}
		})
		r.beams.splice(r.beams.indexOf(beam),1,...bars)
		for(const t of [...r.unexplained,...r.residual]){
			if(t.touches?.beams?.includes(c.beam))t.touches.beams.push(beams[1])
		}
		const reservedLines=[...c.shared,...prior.stems.find(s=>s.id===c.retire).lineIds]
		r.signals.push({reservedLines,kind:'grindă-ambiguă',heads:[head.id],stems:c.stems,beams,proof:c,prior,hypothesis:true,
			note:'Două căi independente între tijele terminale. Capul cu buclă rămâne separat printr-un gol. Umplerea și durata sunt nedeterminate.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
