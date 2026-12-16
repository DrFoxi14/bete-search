'use strict'
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r}=ctx
	for(const c of detect(ctx,im)){
		const s=r.stems.find(t=>t.id===c.stem)
		const before=structuredClone({stem:s})
		const id=1+Math.max(-1,...r.heads.map(t=>t.id),...(r.ownershipConflicts||[]).map(t=>t.head))
		r.heads.push({id,x:c.x,y:c.y,staff:s.staff,stems:[s.id],size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]})
		r.links.headStem.push({headId:id,stemId:s.id,contact:c.source,hypothesis:true})
		s.heads.push(id)
		s.hypothesis=true
		const t=r.unexplained.find(t=>t.kind==='masă'&&t.id===c.mass)
		if(t){
			before.record=structuredClone(t)
			t.touches.heads.push(id)
		}
		r.signals.push({kind:'cap-ambiguu',heads:[id],stems:[s.id],proof:c,before,hypothesis:true,
			items:[{kind:'masă',id:c.mass}],note:'Masa este separată de tijă. Umplerea și durata rămân deschise.'})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('beam-row-gap',advance)
