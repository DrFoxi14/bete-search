'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('rim-dot')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const c of detect(ctx,im)){
		const {proof:p,staff}=c
		const id=1+Math.max(...r.heads.map(q=>q.id))
		const stem=1+Math.max(...r.stems.map(q=>q.id))
		const {head:old,stem:retire,mass}=c.replace,before={}
		function save(key,test,remove=true){
			const list=r.links[key]||r[key]
			const entries=[...list.entries()].filter(([,t])=>test(t))
			before[key]={remove,entries:structuredClone(entries)}
			if(remove)for(const [i] of entries.slice().reverse())list.splice(i,1)
			return entries.map(([,t])=>t)
		}
		save('heads',h=>h.id===old)
		save('stems',s=>s.id===retire)
		save('headStem',t=>t.stemId===retire)
		save('signals',t=>t.stems?.includes(retire)||t.heads?.includes(old))
		for(const key of ['unexplained','residual']){
			const touched=save(key,t=>t.touches?.heads?.includes(old)||t.touches?.stems?.includes(retire)||t.stemContacts?.some(z=>z.stem===retire),false)
			for(const t of touched){
				if(t.touches){
					t.touches.heads=t.touches.heads.filter(i=>i!==old)
					t.touches.stems=t.touches.stems.filter(i=>i!==retire)
				}
				if(t.stemContacts)t.stemContacts=t.stemContacts.filter(z=>z.stem!==retire)
				if(t.id===p.stroke&&t.kind==='trăsătură')t.assignedStem=stem
			}
		}
		const f=g.faces[p.faces[0]],a=g.nodes[p.root],b=g.nodes[p.tip]
		const extent=a=>(Math.max(...a)-Math.min(...a)+1)/r.frame.S
		const size=[extent(f.runs.flatMap(([,a,b])=>[a,b])),extent(f.runs.map(([y])=>y))]
		r.heads.push({id,x:f.x,y:f.y,face:f.id,staff,size,hollow:true,stems:[stem],hypothesis:true,alternatives:[],duration:null})
		r.stems.push({id:stem,lineId:p.line,lineIds:[p.line],staff,heads:[id],beams:[],beamCount:0,
			headPoint:[a.x,a.y],freePoint:[b.x,b.y],x1:a.x,y1:a.y,x2:b.x,y2:b.y,hypothesis:true,alternatives:[]})
		r.links.headStem.push({stemId:stem,headId:id,hypothesis:true,contact:name})
		r.signals.push({kind:'punct-ambiguu',heads:[id],stems:[stem],dots:1,items:[{kind:'masă',id:mass}],
			hypothesis:true,readings:['fără punct','1 punct'],note:'Masă izolată după contur. Durată deschisă.'})
		r.signals.push({kind:'contur-cu-punct',heads:[id],stems:[stem],before,proof:c,hypothesis:true,
			note:'Traseul anterior aparține conturului. Interpretarea anterioară se păstrează în istoric.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
