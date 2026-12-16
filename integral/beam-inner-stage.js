'use strict'
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r}=ctx
	for(const c of detect(ctx,im)){
		const bundle=r.beams.find(b=>b.id===c.beam),id=1+Math.max(...r.beams.map(b=>b.id))
		const stems=r.stems.filter(s=>c.subset.includes(s.id))
		const before=structuredClone({bundle,stems})
		bundle.lineIds=bundle.lineIds.filter(i=>i!==c.line)
		bundle.hypothesis=true
		const pts=ctx.raw.get(c.line).points,[x1,y1]=pts[0],[x2,y2]=pts.at(-1)
		r.beams.push({id,lineId:c.line,lineIds:[c.line],edges:c.tracks[0],stems:c.subset,x1,y1,x2,y2,hypothesis:true})
		for(const s of stems){
			s.beams.push(id)
			s.hypothesis=true
			r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true,contact:s.id===c.terminal?'mass':'joint'})
		}
		r.signals.push({kind:'grindă-ambiguă',heads:stems.flatMap(s=>s.heads),stems:c.stems,beams:[bundle.id,id],proof:c,before,
			hypothesis:true,note:'Ramură interioară separată. Traseele exterioare rămân reunite și durata rămâne deschisă.'})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('beam-inner',advance)
