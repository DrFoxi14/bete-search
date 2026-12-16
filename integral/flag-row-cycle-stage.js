'use strict'
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r}=ctx
	for(const p of detect(ctx,im)){
		const i=r.signals.findIndex(q=>q.kind==='steag-ambiguu'&&q.stems.includes(p.stem))
		const s=r.stems.find(q=>q.id===p.stem),heads=r.heads.filter(h=>p.heads.includes(h.id))
		const before=structuredClone({signal:r.signals[i],stem:s,heads})
		for(const h of heads)Object.assign(h,{duration:null,hypothesis:true})
		s.hypothesis=true
		s.alternatives.push({beamCount:2,source:'steag'})
		const parts=p.parts.map((a,k)=>({kind:'steag-ambiguu',hypothesis:true,source:name,stems:[p.stem],heads:p.heads,
			flags:k+1,items:before.signal.items.filter(u=>a.items.includes(u.id)),proof:p,
			readings:['fără steag','1 steag','2 steaguri'],requires:k?[1]:[],
			note:'Brațe distincte legate prin rând. Al doilea nivel depinde de primul. Durata rămâne deschisă.'}))
		r.signals[i]={...parts[0],before}
		r.signals.push(parts[1])
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('flag-row-cycle',advance)
