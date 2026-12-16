'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const span=process.argv.includes('--beam-shared-span')
const rung=process.argv.includes('--beam-rungs')
const terminal=process.argv.includes('--beam-terminal-mass')
const detect=span?require('./beam-shared-span').spans:rung?require('./beam-rungs').rungs:terminal?require('./beam-terminal-mass').terminalMass:require('./beam-continuation').continuations
const dir='data/int-results/integral-beam-'+(span?'shared-span':rung?'rungs':terminal?'terminal-mass':'continuation')
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-beam-'+(span?'rungs':rung?'terminal-mass':terminal?'continuation':'carriers')+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const byId=new Map(g.edges.map(e=>[e.id,e]))
	for(const c of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const beam=r.beams.find(b=>b.id===c.beam),last=Math.max(...r.beams.map(b=>b.id))
		const beams=c.members.map((_,i)=>i?last+i:c.beam)
		const stems=r.stems.filter(s=>c.stems.includes(s.id))
		const prior=structuredClone({beam,stems,links:r.links.beamStem.filter(t=>t.beamId===beam.id),heads:[],touches:[]})
		for(const s of stems){
			s.beams=s.beams.filter(id=>id!==c.beam).concat(beams.filter((id,i)=>c.members[i].includes(s.id)))
			if(s.beamCount!==s.beams.length){
				const h=r.heads.find(t=>t.id===s.heads[0])
				prior.heads.push(structuredClone(h))
				h.duration=null
				h.hypothesis=true
			}
			s.beamCount=s.beams.length
			s.hypothesis=true
		}
		r.links.beamStem=r.links.beamStem.filter(t=>t.beamId!==beam.id)
		const bars=beams.map((id,i)=>{
			for(const stemId of c.members[i])r.links.beamStem.push({beamId:id,stemId,contact:c.masses?.some(t=>t.stem===stemId&&t.line===c.lines[i][0])||stemId===c.terminal?'mass':c.sharedRows?.some(t=>t.stem===stemId&&t.line===c.lines[i][0])?'shared-row':'joint',hypothesis:true})
			const lineIds=c.lines[i],lineId=lineIds[0],pts=ctx.raw.get(lineId).points
			const [x1,y1]=pts[0],[x2,y2]=pts.at(-1)
			return {id,lineId,lineIds,edges:c.tracks[i],stems:c.members[i],x1,y1,x2,y2,hypothesis:true}
		})
		r.beams.splice(r.beams.indexOf(beam),1,...bars)
		for(const key of ['unexplained','residual'])for(const [i,t] of r[key].entries()){
			if(!t.touches?.beams?.includes(c.beam))continue
			prior.touches.push({key,i,beams:t.touches.beams})
			const endpoints=new Set((t.edges||[]).flatMap(id=>[byId.get(id).a,byId.get(id).b]))
			const touches=bars.filter(bar=>bar.edges.some(id=>endpoints.has(byId.get(id).a)||endpoints.has(byId.get(id).b)))
			t.touches.beams=[...t.touches.beams.filter(id=>id!==c.beam),...touches.map(b=>b.id)]
		}
		r.signals.push({kind:'grindă-ambiguă',heads:stems.flatMap(s=>s.heads),stems:c.stems,beams,proof:c,prior,
			reservedLines:c.shared,hypothesis:true,note:span?'Două trasee trec prin noduri comune. Ramura de pe portativ rămâne ipotetică.':rung?'Cele două trasee au legături distincte în ordinea tijelor. Durata rămâne deschisă.':terminal?'Terminațiile celor două grinzi și ale tijei aparțin aceleiași mase. Duratele rămân ipoteze.':c.partial?'Ramura liberă ajunge la o singură tijă. Durata rămâne deschisă.':'Al doilea traseu întâlnește tijele prin prelungiri. Ritmul rămâne deschis.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
