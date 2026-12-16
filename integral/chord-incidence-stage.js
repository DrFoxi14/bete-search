'use strict'
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{g,r}=ctx
	for(const c of detect(ctx,im)){
		const stems=[c.source,c.target].map(i=>r.stems.find(s=>s.id===i))
		const h=r.heads.find(t=>t.id===c.head),link=r.links.headStem.findIndex(t=>t.headId===h.id)
		const k=r.signals.findIndex(t=>t.kind==='cap-prin-gol'&&t.heads.includes(h.id))
		const before=structuredClone({stems,h,link:r.links.headStem[link],signal:r.signals[k]})
		stems[0].heads=[]
		stems[1].heads.push(h.id)
		for(const s of stems)s.hypothesis=true
		Object.assign(h,{stems:[c.target],hypothesis:true,duration:null})
		r.links.headStem[link]={headId:h.id,stemId:c.target,contact:name,hypothesis:true}
		r.signals[k]={kind:'cap-sau-acord',heads:[h.id],stems:[c.source,c.target],before,proof:c,hypothesis:true,
			note:'Ramură incidentă direct pe tija vecină. Legătura anterioară urmează portativul. Tija rămasă fără cap și durata sunt deschise.'}
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('chord-incidence',advance)
