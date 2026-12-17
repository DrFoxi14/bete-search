'use strict'
let whiteMap,whiteWorker,region=null
function clearWhite(){
	whiteWorker?.terminate()
	whiteMap=whiteWorker=null
	region=null
}
function paintWhite(){
	if(!whiteMap||mode!=='white')return
	const c=$('sheet').getContext('2d')
	const image=c.createImageData(source.width,source.height)
	const {labels,border}=whiteMap
	const palette=[[218,239,235],[235,225,249],[251,232,205],[209,230,252]]
	const adjacent=selected?.whiteProof?.region===region?selected.whiteProof.island?.adjacent:undefined
	const peach=[255,175,115]
	const ink=[18,39,42],open=[243,246,244],focus=[35,217,172]
	for(let i=0;i<labels.length;i++){
		const id=labels[i]
		const color=id<0?ink:id===region?focus:id===adjacent?peach:border[id]?open:palette[id%palette.length]
		const k=4*i
		image.data[k]=color[0]
		image.data[k+1]=color[1]
		image.data[k+2]=color[2]
		image.data[k+3]=255
	}
	c.putImageData(image,0,0)
}
function requestWhite(){
	if(!ready||!mask||whiteWorker)return
	if(whiteMap){paintWhite();return}
	const worker=whiteWorker=new Worker('/white-worker.js')
	worker.onmessage=e=>{
		if(worker!==whiteWorker)return
		whiteMap=e.data
		whiteMap.open=whiteMap.border.reduce((n,x)=>n+x,0)
		worker.terminate()
		whiteWorker=null
		paintWhite()
		draw()
	}
	worker.onerror=()=>{
		if(worker!==whiteWorker)return
		clearWhite()
		show('mask')
		$('info').textContent='Harta hârtiei nu a putut fi calculată.'
	}
	worker.postMessage({width:source.width,height:source.height,v:mask})
}
function selectWhite(e){
	if(!whiteMap)return
	const box=$('paper').getBoundingClientRect()
	const x=Math.floor((e.clientX-box.left)*source.width/box.width)
	const y=Math.floor((e.clientY-box.top)*source.height/box.height)
	const id=x>=0&&y>=0&&x<source.width&&y<source.height?whiteMap.labels[y*source.width+x]:null
	region=id===region?null:id
	paintWhite()
	draw()
}
function describeWhite(){
	$('hint').textContent='Calculez regiunile de hârtie…'
	$('info').textContent='Analiză separată a hârtiei pe masca paginii.'
	if(!whiteMap)return
	const {area,border,open}=whiteMap
	const description=region===null?'Selectează o regiune albă':region<0?'Cerneală':
		'Regiunea #'+region+' · '+area[region].toLocaleString('ro-RO')+' px · '+(border[region]?'atinge marginea':'închisă')
	$('hint').textContent=description
	if(selected?.whiteProof&&selected.whiteProof.region===region){
		const c=$('marks').getContext('2d')
		c.strokeStyle='#c61d69'
		c.lineWidth=2/scale
		c.beginPath()
		c.arc(selected.x,selected.y,Math.max(9,6/scale),0,2*Math.PI)
		c.stroke()
	}
	$('info').textContent=(area.length-open)+' regiuni închise · '+open+' la margine. Culorile se repetă. Verde indică regiunea selectată.\n'+description+((selected?.whiteProof&&selected.whiteProof.region===region)?'\nCap #'+selected.id+' · spațiul '+((selected.whiteProof.index+1)/2)+' · ipoteză. '+(selected.whiteProof.island?.adjacent!==undefined?'Portocaliu indică regiunea vecină cu vârful tijei. Asocierea rămâne neverificată. ':'')+'Vezi legăturile în Suprapunere.':'')
}
