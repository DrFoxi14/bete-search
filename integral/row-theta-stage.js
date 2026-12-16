'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('row-theta')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const c of detect(ctx,im)){
		const {proof:p,staff}=c
		const id=1+Math.max(...r.heads.map(q=>q.id))
		const stem=c.stem??1+Math.max(...r.stems.map(q=>q.id))
		if(name==='chord-row-forks'){
			const s=r.stems.find(t=>t.id===stem),before=structuredClone(s)
			const root=g.nodes[p.root],far=g.nodes[p.far]
			const x=(root.x+far.x)/2,y=(root.y+far.y)/2
			const points=g.edges.filter(e=>p.edges.includes(e.id)).flatMap(e=>e.points)
			const size=[0,1].map(k=>{
				const a=points.map(pt=>pt[k])
				return (Math.max(...a)-Math.min(...a)+1)/r.frame.S
			})
			r.heads.push({id,x,y,staff,size,hollow:false,stems:[stem],hypothesis:true,alternatives:[],duration:null})
			s.heads.push(id)
			s.hypothesis=true
			s.branchContacts=[...(s.branchContacts||[]),{head:id,node:p.root}]
			r.links.headStem.push({stemId:stem,headId:id,hypothesis:true,contact:name})
			r.signals.push({kind:'ramură-de-acord',heads:[id],stems:[stem],before,proof:c,hypothesis:true,
				competingBeams:p.competingBeams,
				note:p.competingBeams.length?'Aceeași primitivă aparține și unei ipoteze de grindă. Durata rămâne deschisă.':'Două ramuri ale aceleiași tije între continuările rândurilor. Durata și conflictele existente rămân deschise.'})
			continue
		}
		const fs=p.faces.map(i=>g.faces[i]),runs=fs.flatMap(f=>f.runs)
		const xs=runs.flatMap(([,a,b])=>[a,b]),ys=runs.map(([y])=>y)
		const extent=a=>(Math.max(...a)-Math.min(...a)+1)/r.frame.S
		const detached=name==='detached-fork'||name==='detached-ring'||name==='paired-dots'
		const x=fs.reduce((v,f)=>v+f.x,0)/fs.length,y=fs.reduce((v,f)=>v+f.y,0)/fs.length
		r.heads.push({id,x,y,faces:p.faces,staff,size:[extent(xs),extent(ys)],hollow:true,stems:[stem],
			hypothesis:true,alternatives:[],duration:null})
		const a=g.nodes[p.root],b=g.nodes[p.tip],contact=[a.x,a.y]
		let before
		if(c.stem==null){
			const u=r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===p.stroke)
			before=structuredClone(u)
			u.assignedStem=stem
			r.stems.push({id:stem,lineId:p.line,lineIds:[p.line],staff,heads:[id],beams:[],beamCount:0,
				headPoint:detached?null:contact,...(detached?{detachedEnd:contact}:{}),freePoint:[b.x,b.y],x1:a.x,y1:a.y,x2:b.x,y2:b.y,hypothesis:true,alternatives:[]})
		}else if(p.mass!=null){
			const s=r.stems.find(t=>t.id===stem)
			before=structuredClone(s)
			s.heads.push(id)
			s.hypothesis=true
			s.massContacts=[...(s.massContacts||[]),{head:id,mass:p.mass}]
		}else{
			const s=r.stems.find(t=>t.id===stem)
			before=structuredClone(s)
			s.heads.push(id)
			s.hypothesis=true
			s.headContacts=[...(s.headContacts||[s.headPoint]),contact]
			s.headPoint=contact
			s.x1=s.freePoint[0]
			s.y1=s.freePoint[1]
			s.x2=a.x
			s.y2=a.y
			for(const key of ['u','vTop','vBottom','length'])delete s[key]
		}
		r.links.headStem.push({stemId:stem,headId:id,hypothesis:true,contact:name})
		if(p.peer){
			for(const [q,b,m] of [[id,stem,p.peer.single],[p.peer.head,p.peer.stem,p.peer.mass]]){
				r.signals.push({kind:'punct-ambiguu',heads:[q],stems:[b],dots:1,items:[{kind:'masă',id:m}],
					hypothesis:true,readings:['fără punct','1 punct'],note:'Două mase în ordinea capetelor. Durata rămâne deschisă.'})
			}
		}
		r.signals.push({kind:['rim-carrier','rim-outside','rim-relay'].includes(name)?'tijă-pe-contur':detached?'contur-detașat':'contur-traversat',heads:[id],stems:[stem],before,proof:c,hypothesis:true,
			note:['rim-carrier','rim-outside','rim-relay'].includes(name)?'Trăsătura urmează conturul înainte de a ieși din el. Durata rămâne deschisă.':detached?'Tija și conturul nu au contact în graf. Asociere condiționată de ordinea evenimentelor, fără durată.':'Două goluri separate de un rând comun. Durată nedeterminată.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
