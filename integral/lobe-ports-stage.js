'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('lobe-ports')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const c of detect(ctx,im)){
		const indirect=[]
		for(const {stem,head} of c.contacts){
			const s=r.stems.find(t=>t.id===stem),h=r.heads.find(t=>t.id===head)
			const index=r.links.headStem.findIndex(t=>t.stemId===stem&&t.headId!==head)
			indirect.push({index,link:r.links.headStem[index],stems:h.stems,heads:s.heads,stem,head})
			h.stems=[stem]
			s.heads=[head]
		}
		r.links.headStem=r.links.headStem.filter(t=>!indirect.some(u=>u.link===t))
		r.signals.push({kind:'contact-prin-alt-lob',stems:c.contacts.map(t=>t.stem),heads:c.contacts.map(t=>t.head),
			proof:c,indirect,hypothesis:true,note:'Contactele indirecte rămân posibile. Apartenența la voci este nedecisă.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
