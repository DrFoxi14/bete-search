'use strict'
const assert=require('assert/strict')
const {index}=require('./cross-index')
const {component}=require('./node-ink')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r,g}=ctx
	for(const proof of detect(ctx,im)){
		let id=proof.mass
		if(proof.sourceNode!=null){
			const m=component(g,g.nodes[proof.sourceNode],im)
			assert(m)
			id=g.masses.length
			g.masses.push({id,...m})
		}
		r.signals.push({kind:'punct-ambiguu',heads:[proof.head],stems:[proof.stem],dots:1,
			items:[{kind:'masă',id}],readings:['fără punct','1 punct'],proof:{...proof,masses:[id]},
			note:'Câte o componentă izolată în spațiul fiecărui cap. Durata rămâne deschisă.'})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('node-dots',advance)
