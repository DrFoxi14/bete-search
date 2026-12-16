'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('paired-faces')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const c of detect(ctx,im)){
		const {proof:p,head,staff,stems,symbol}=c,before={}
		const owns=i=>stems.includes(i)
		const save=(field,test,remove=false)=>{
			const list=r.links[field]||r[field]
			const entries=[...list.entries()].filter(([,t])=>test(t))
			before[field]={entries:structuredClone(entries),remove}
			if(remove)for(const [i] of entries.slice().reverse())list.splice(i,1)
			return entries.map(([,t])=>t)
		}
		const added=1+Math.max(...r.heads.map(q=>q.id)),stem=1+Math.max(...r.stems.map(q=>q.id))
		save('heads',h=>h.id===head,true)
		save('stems',s=>owns(s.id),true)
		save('headStem',t=>owns(t.stemId),true)
		save('signals',t=>t.stems?.some(owns)||t.heads?.includes(head),true)
		for(const key of ['unexplained','residual']){
			const touched=save(key,t=>t.touches?.heads?.includes(head)||t.touches?.stems?.some(owns)||t.stemContacts?.some(z=>owns(z.stem)))
			for(const t of touched){
				if(t.touches){
					t.touches.heads=t.touches.heads.filter(i=>i!==head)
					t.touches.stems=t.touches.stems.filter(i=>!owns(i))
				}
				if(t.stemContacts)t.stemContacts=t.stemContacts.filter(z=>!owns(z.stem))
				if(t.kind==='trăsătură'&&t.id===p.stroke)t.assignedStem=stem
			}
		}
		const heads=[head,added],target=heads[p.k]
		for(const [i,id] of heads.entries()){
			const f=g.faces[p.faces[i]]
			const xs=f.runs.flatMap(([,a,b])=>[a,b]),ys=f.runs.map(([y])=>y)
			const extent=a=>(Math.max(...a)-Math.min(...a)+1)/r.frame.S
			r.heads.push({id,x:f.x,y:f.y,face:f.id,staff,size:[extent(xs),extent(ys)],hollow:true,stems:i===p.k?[stem]:[],
				hypothesis:true,alternatives:[],duration:null})
		}
		const a=g.nodes[p.root],b=g.nodes[p.tip]
		r.stems.push({id:stem,lineId:p.line,lineIds:[p.line],staff,heads:[target],beams:[],beamCount:0,
			headPoint:[a.x,a.y],freePoint:[b.x,b.y],x1:a.x,y1:a.y,x2:b.x,y2:b.y,hypothesis:true,alternatives:[]})
		r.links.headStem.push({stemId:stem,headId:target,hypothesis:true,contact:name})
		r.links.accidentalHead.push({symbol,head:target,staff,hypothesis:true})
		r.signals.push({kind:'capete-pe-contururi',heads,stems:[stem],before,proof:c,hypothesis:true,
			note:'Două contururi și o tijă independentă. Duratele și vocile rămân nedeterminate.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
