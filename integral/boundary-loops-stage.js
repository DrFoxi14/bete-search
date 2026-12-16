'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('boundary-loops')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const proof of detect(ctx,im)){
		const {head,stem,bar}=proof
		const take=(a,match)=>{
			const i=a.findIndex(match)
			if(i<0)throw Error('Missing archived owner')
			return [i,a.splice(i,1)[0]]
		}
		const before={heads:take(r.heads,h=>h.id===head),stems:take(r.stems,s=>s.id===stem),
			headStem:take(r.links.headStem,t=>t.headId===head),records:[]}
		const omit=a=>a.filter(i=>i!==stem)
		for(const key of ['staffSignals','signals','unexplained','disagree','residual']){
			for(const [i,t] of r[key].entries()){
				if(!t.competingStems?.includes(stem)&&!t.stems?.includes(stem)&&!t.touches?.stems?.includes(stem)&&
					!t.stemContacts?.some(t=>t.stem===stem))continue
				before.records.push({key,i,value:structuredClone(t)})
				if(t.competingStems?.includes(stem)){
					t.competingStems=omit(t.competingStems)
					t.note='Lectura de notă este arhivată. Limita măsurii rămâne ipotetică.'
				}
				if(t.stems?.includes(stem)){
					t.stems=omit(t.stems)
					t.hypothesis=true
					t.note='Punte deschisă după suspendarea unei tije concurente cu o bară.'
				}
				if(t.touches?.stems?.includes(stem)){
					t.touches.stems=omit(t.touches.stems)
					t.touches.barlines=[...new Set([...t.touches.barlines,bar])]
				}
				if(t.stemContacts)t.stemContacts=t.stemContacts.filter(t=>t.stem!==stem)
			}
		}
		r.staffSignals.push({kind:'buclă-la-limită',barline:bar,hypothesis:true,proof,before,
			note:'Bucla folosește contactul dintre rând și bară. Lectura alternativă de notă rămâne în arhivă.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
