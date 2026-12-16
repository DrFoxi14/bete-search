'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('port-ownership')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	for(const p of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const s=r.stems.find(s=>s.id===p.stem),signal=r.signals[p.signal]
		const take=(items,match)=>{
			const index=items.findIndex(match)
			if(index<0)throw Error('Missing ownership record')
			return {index,item:items.splice(index,1)[0]}
		}
		const before={heads:s.heads,signalHeads:signal.heads,contacts:[],
			head:take(r.heads,h=>h.id===p.drop),link:take(r.links.headStem,t=>t.headId===p.drop)}
		s.heads=[p.keep]
		signal.heads=[p.keep]
		for(const key of ['unexplained','residual'])for(const [i,t] of r[key].entries()){
			if(!t.touches?.heads?.includes(p.drop))continue
			before.contacts.push({key,i,heads:t.touches.heads})
			t.touches.heads=t.touches.heads.filter(id=>id!==p.drop)
		}
		r.signals.push({kind:'atribuire-ambiguă',heads:[p.keep],stems:[p.stem],before,proof:p,hypothesis:true,
			note:'Toate contactele masei sunt ocupate de rând, tijă și ramura de grindă. Lectura cu cap suplimentar rămâne în istoric.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
