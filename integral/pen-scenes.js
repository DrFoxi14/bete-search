'use strict'
const {execFileSync}=require('node:child_process')
// Drawing parameters belong to the fixtures only.
function draw(kind,{width=5,slope=0,turn=0,staff=true,open=false,shift=0,lean=0}={}){
	const size=320,v=new Uint8Array(size*size)
	const layers={}
	let part='staff'
	const point=(x,y)=>{
		for(let i=0;i<turn;i++)[x,y]=[size-1-y,x]
		return [x,y]
	}
	function disc(x,y,r){
		for(let j=Math.floor(y-r);j<=y+r;j++)for(let i=Math.floor(x-r);i<=x+r;i++){
			if((i-x)**2+(j-y)**2<=r*r){
				const [u,w]=point(i,j)
				v[w*size+u]=1
				if(!layers[part])layers[part]=new Set()
				layers[part].add(w*size+u)
			}
		}
	}
	function line(a,b){
		const steps=Math.ceil(2*Math.hypot(a[0]-b[0],a[1]-b[1]))
		for(let i=0;i<=steps;i++)disc(a[0]+(b[0]-a[0])*i/steps,a[1]+(b[1]-a[1])*i/steps,width/2)
	}
	if(staff)for(let y=110;y<=230;y+=30)line([16,y],[303,y])
	const heads=[],tips=[]
	function note(x,y,end){
		heads.push(point(x,y))
		const tip=[x+12+lean,end]
		tips.push(tip)
		part='head'+heads.length
		if(open){
			for(let i=0;i<360;i++)disc(x+12*Math.cos(i*Math.PI/180),y+12*Math.sin(i*Math.PI/180),width/2)
		}else disc(x,y,13)
		part='stem'+heads.length
		line([x+12,y],tip)
	}
	note(85,215+shift,85)
	if(kind==="three"||kind==="four"){
		note(145,185+shift,85)
		note(205,215+shift,85)
		if(kind==="four")note(265,185+shift,85)
	}
	if(kind==='pair'||kind==='split'){
		note(218,185+shift,85+slope)
		part='beam'
		if(kind==='pair')line(...tips)
	}
	if(kind==='flag'){
		part='flag'
		let a=tips[0]
		for(let i=1;i<=80;i++){
			const t=i/80,b=[97+lean+40*Math.sin(t*2),85+65*t*t]
			line(a,b)
			a=b
		}
	}
	return {size,v,layers,heads,tips:tips.map(p=>point(...p))}
}
function extract({size,v}){
	const header=JSON.stringify({id:0,width:size,height:size,format:'gray-f32le'})+'\n'
	const input=Buffer.concat([Buffer.from(header),Buffer.from(Float32Array.from(v,x=>1-x).buffer)])
	const doc=JSON.parse(execFileSync('./port/cpp17/build/idsr',['--batch'],{input,maxBuffer:16000000}))
	if(!doc.ok)throw Error(doc.error)
	return doc
}
module.exports={draw,extract}
