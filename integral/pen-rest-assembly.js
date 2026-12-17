'use strict'
const source='pen-rest-assembly'
const next=a=>1+Math.max(-1,...a.map(t=>t.id))
function candidates(input,im){
	const marks=[]
	for(const proof of require('./pen-rest-rail').candidates(input,im)){
		marks.push({proof,kind:'pauză-pătrime',edges:proof.quarter})
		if(proof.rails.length===1)marks.push({proof,kind:'pauză-doime',edges:[proof.rails[0].edge]})
	}
	for(const proof of require('./pen-rail-fan').candidates(input,im)){
		if(proof.half){
			marks.push({proof,kind:'pauză-doime',edges:proof.half})
			if(proof.neighbors.length===1)marks.push({proof,kind:'pauză-optime',edges:proof.neighbors[0].edges})
		}else marks.push({proof,kind:'steag-ambiguu',edges:proof.edges})
	}
	const r=input.relations
	return marks.filter(p=>!marks.some(q=>q!==p&&q.edges.some(i=>p.edges.includes(i)))&&
		!r.signals.some(t=>t.source===source&&t.edges.some(i=>p.edges.includes(i)))&&
		(p.proof.flag===undefined||!r.signals.some(t=>t.items?.some(i=>i.kind==='trăsătură'&&i.id===p.proof.flag))))
}
function apply({relations:r,res},p){
	const {proof,kind,edges}=p,{staff}=proof
	const shared={source,hypothesis:true,staff}
	if(kind==='steag-ambiguu'){
		const g=res.graph,a=g.nodes[proof.start],b=g.nodes[proof.end],h=g.nodes[proof.w]
		const stem=next(r.stems),head=next(r.heads)
		const pixels=proof.shaft.flatMap(i=>g.edges[i].points)
		r.stems.push({...shared,id:stem,lineId:proof.line,lineIds:[proof.line],heads:[head],beams:[],beamCount:0,
			alternatives:[],headPoint:[b.x,b.y],freePoint:[a.x,a.y],x1:a.x,y1:a.y,x2:b.x,y2:b.y,
			inkPath:{from:proof.start,to:proof.end,edges:proof.shaft,pixels}})
		r.heads.push({...shared,id:head,x:h.x,y:h.y,size:[0,0],hollow:false,pos:null,duration:null,stems:[stem],alternatives:[]})
		r.links.headStem.push({headId:head,stemId:stem,contact:'branch',hypothesis:true})
		r.signals.push({...shared,kind,heads:[head],stems:[stem],flags:1,items:[{kind:'trăsătură',id:proof.flag}],proof,edges})
	}else{
		const id=next(r.symbols)
		r.symbols.push({...shared,id,kind,edges,strokes:[],masses:[],duration:null})
		r.signals.push({...shared,kind:'atribuire-ambiguă',heads:[],stems:[],symbol:id,proof,edges})
	}
}
module.exports={candidates,apply}
