'use strict'
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r}=ctx
	for(const p of detect(ctx,im)){
		const s=r.stems.find(s=>s.id===p.stem),heads=r.heads.filter(h=>s.heads.includes(h.id))
		const before=structuredClone({signal:r.signals[p.index],stem:s,heads})
		for(const h of heads)Object.assign(h,{duration:null,hypothesis:true})
		s.alternatives=s.alternatives.filter(q=>q.source!=='steag')
		r.signals[p.index]={kind:'steag-incompatibil-cu-grupul',heads:s.heads,stems:[s.id],beams:p.beams,
			hypothesis:true,proof:p,before,
			note:'În lectura cu grinzi, vechea atribuire de steag nu se susține. Istoricul păstrează alternativa și cerneala.'}
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('flag-conflicts',advance)
