'use strict'
const assert=require('assert/strict')
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r}=ctx
	for(const proof of detect(ctx,im)){
		const i=r.signals.findIndex(t=>t.kind==='punct-ambiguu'&&t.heads.includes(proof.head)&&
			t.items.every(q=>q.kind==='trăsătură'&&proof.arms.includes(q.id)))
		assert(i>=0)
		const before=r.signals[i]
		if(proof.split){
			before.inkPartition=proof
			continue
		}
		r.signals[i]={kind:'capăt-de-linie-ambiguu',heads:before.heads,stems:before.stems,items:before.items,
			hypothesis:true,proof,before,note:'Ramuri terminale ale liniei suplimentare. Nu există un punct separat demonstrat. Durata rămâne deschisă.'}
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('ledger-tips',advance)
