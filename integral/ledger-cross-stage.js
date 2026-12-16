'use strict'
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r}=ctx
	for(const proof of detect(ctx,im)){
		const before=r.signals[proof.signal]
		r.signals[proof.signal]={kind:'contact-ambiguu',before,proof,
			heads:[...before.heads,proof.head],stems:[...new Set([...before.stems,proof.stem])],
			items:before.items,readings:['punct în contact','dublu diez','alt semn'],
			note:'Trăsăturile ating linia suplimentară a altui cap. Proprietarul și interpretarea rămân deschise.'}
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('ledger-cross',advance)
