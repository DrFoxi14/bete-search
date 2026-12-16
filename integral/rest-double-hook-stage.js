'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('rest-double-hook')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const c of detect(ctx,im)){
		const {stem,heads,proof}=c,before={}
		const stems=c.stems||[stem],owns=i=>stems.includes(i)
		const fork=proof.fork!=null
		const save=(field,test,remove=false)=>{
			const list=r.links[field]||r[field]
			const entries=[...list.entries()].filter(([,t])=>test(t))
			before[field]={entries:structuredClone(entries),remove}
			if(remove)for(const [i] of entries.slice().reverse())list.splice(i,1)
			return entries.map(([,t])=>t)
		}
		save('heads',h=>heads.includes(h.id),true)
		save('stems',s=>owns(s.id),true)
		save('headStem',t=>owns(t.stemId),true)
		save('signals',t=>t.stems?.some(owns)||t.heads?.some(i=>heads.includes(i)),true)
		for(const key of ['unexplained','residual']){
			const touched=save(key,t=>t.touches?.heads?.some(i=>heads.includes(i))||t.touches?.stems?.some(owns)||t.stemContacts?.some(z=>owns(z.stem)))
			for(const t of touched){
				if(t.touches){
					t.touches.heads=t.touches.heads.filter(i=>!heads.includes(i))
					t.touches.stems=t.touches.stems.filter(i=>!owns(i))
				}
				if(t.stemContacts)t.stemContacts=t.stemContacts.filter(z=>!owns(z.stem))
			}
		}
		const id=1+Math.max(-1,...r.symbols.map(t=>t.id))
		const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.length&&t.edges.every(i=>proof.edges.includes(i))).map(t=>t.id)
		r.symbols.push({id,kind:name==='natural-arms'?'becar':fork?'pauză-optime':'pauză-șaisprezecime',staff:c.staff,edges:proof.edges,...(proof.contact||proof.shared?{sharedContact:proof.contact||proof.shared}:{}),masses:proof.masses||[],strokes,hypothesis:true,duration:null})
		if(c.target!=null)r.links.accidentalHead.push({symbol:id,head:c.target,staff:c.staff,hypothesis:true})
		const priorSignal=['rest-mass-fork','rest-row-hook','rest-inner-hook'].includes(name)&&before.signals.entries[0]?.[1]
		const alternative=priorSignal?{...priorSignal,heads:[],stems:(priorSignal.stems||[]).filter(i=>!owns(i))}:{kind:'atribuire-ambiguă'}
		if(name==='rest-inner-hook'&&proof.dot)Object.assign(alternative,{kind:'punct-ambiguu',heads:[],stems:[],dots:1,items:[{kind:'masă',id:proof.dot.mass}],readings:['fără punct','1 punct']})
		const slot=name==='rest-inner-hook'&&priorSignal?before.signals.entries[0][0]:r.signals.length
		r.signals.splice(slot,0,{...alternative,symbol:id,before,proof:c,hypothesis:true,
			note:name==='rest-terminal'?'Bifurcație la ieșirea din masă, cu pixel terminal verificat. Pauză posibilă, fără durată. Lectura ca notă rămâne în istoric.':name==='rest-branch'?'Braț ramificat sau legat printr-un rând comun. Pauză posibilă, fără durată. Lectura ca notă rămâne în istoric.':name==='rest-inner-hook'?'Braț și nod izolat conectate prin masa de cerneală. Pauză posibilă, fără durată. Lectura ca notă rămâne în istoric.':name==='rest-row-hook'?'Braț liber sau întors pe rând și coadă cu traversări succesive. Pauză posibilă, fără durată. Lectura ca notă rămâne în istoric.':name==='rest-mass-fork'?'Două brațe terminale unite prin masa de cerneală. Pauză posibilă, fără durată. Lectura ca notă și incertitudinile inițiale sunt păstrate.':name==='natural-arms'?'Brațe opuse pe același nucleu. Lectura pe două voci rămâne în istoric.':fork?'Bifurcație deschisă. Lectura ca notă rămâne în istoric. Durată nedeterminată.':'Două atașări pe o coadă comună. Lectura ca acord rămâne în istoric. Durată nedeterminată.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
