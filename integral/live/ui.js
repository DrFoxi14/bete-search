'use strict'
const $=id=>document.getElementById(id)
const layers=[
	['heads','Capete de note','#00796a'],['stems','Tije','#1864de'],['beams','Grinzi','#de5425'],
	['bars','Bare de măsură','#9c3ac6'],['signs','Simboluri','#c61d69']
]
const source=document.createElement('canvas'),copy=document.createElement('canvas')
let gray,mask,threshold,scale=1,mode='overlay',frames=[],live=true,selected,controller,loadId=0,pdfFile,ready=false
const viewport=$('viewport'),historyBar=$('history')
const current=()=>frames[+historyBar.value]
for(const [k,name,color] of layers){
	const label=document.createElement('label')
	label.className='layer'
	label.innerHTML='<input type="checkbox" checked id="'+k+'">'+name+'<b id="'+k+'Count">–</b>'
	label.firstChild.style.accentColor=color
	label.onchange=draw
	$('layers').append(label)
}
function zoom(value,x=viewport.clientWidth/2,y=viewport.clientHeight/2){
	const box=$('paper').getBoundingClientRect(),v=viewport.getBoundingClientRect()
	const px=(x+v.left-box.left)/scale,py=(y+v.top-box.top)/scale
	scale=Math.min(6,Math.max(.01,value))
	$('paper').style.width=source.width*scale+'px'
	$('paper').style.height=source.height*scale+'px'
	$('fit').textContent=Math.round(100*scale)+'%'
	const next=$('paper').getBoundingClientRect()
	viewport.scrollBy(next.left-v.left+px*scale-x,next.top-v.top+py*scale-y)
	draw()
}
function fit(){zoom(Math.min((viewport.clientWidth-50)/source.width,(viewport.clientHeight-50)/source.height))}
$('fit').onclick=fit
$('plus').onclick=()=>zoom(scale*1.5)
$('minus').onclick=()=>zoom(scale/1.5)
viewport.onwheel=e=>{
	if(!e.ctrlKey&&!e.metaKey)return
	e.preventDefault()
	const box=viewport.getBoundingClientRect()
	zoom(scale*Math.exp(-e.deltaY/180),e.clientX-box.left,e.clientY-box.top)
}
let drag
viewport.onpointerdown=e=>{
	viewport.setPointerCapture(e.pointerId)
	drag={x:e.clientX,y:e.clientY,l:viewport.scrollLeft,t:viewport.scrollTop}
}
viewport.onpointermove=e=>{if(drag)viewport.scrollTo(drag.l+drag.x-e.clientX,drag.t+drag.y-e.clientY)}
viewport.onpointercancel=()=>{drag=null}
viewport.onpointerup=e=>{
	const moved=!drag||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>4
	drag=null
	if(!moved&&mode==='white')return selectWhite(e)
	if(moved||mode!=='overlay'||!current())return
	const box=$('paper').getBoundingClientRect()
	let distance=14
	selected=null
	if($('signs').checked)for(const s of current().graph.signs){
		for(const path of s.paths)for(const [x,y] of path){
			const d=Math.hypot(x*scale+box.left-e.clientX,y*scale+box.top-e.clientY)
			if(d<distance){distance=d;selected=s}
		}
	}
	if($('heads').checked)for(const h of current().graph.heads){
		const d=Math.hypot(h.x*scale+box.left-e.clientX,h.y*scale+box.top-e.clientY)
		if(d<distance){distance=d;selected=h}
	}
	draw()
}
$('inspectRow').onclick=()=>inspect('rowProof')
$('inspectWhite').onclick=()=>{
	inspect('whiteProof')
	if(selected?.whiteProof){
		region=selected.whiteProof.region
		show('white')
	}
}
$('inspectSpace').onclick=()=>inspect('spaceProof')
function describeSteps(deltas){
	if(!deltas.length)return 'conflict între poziții'
	if(deltas.every(x=>x===0))return 'aceeași poziție'
	if(deltas.every(x=>x>0)||deltas.every(x=>x<0)){
		const distance=deltas.map(Math.abs).sort((a,b)=>a-b)
		return (deltas[0]>0?'în jos':'în sus')+' · '+distance.join(', ')+(distance.length===1&&distance[0]===1?' pas':' pași')
	}
	return 'variante în pași (+ în jos) '+deltas.join(', ')
}
function chordSites(g){
	const ids=new Set(g?.staffSteps?.chords.flatMap(t=>t.comparisons.flatMap(p=>p.heads)))
	return g?.heads.filter(h=>ids.has(h.id))||[]
}
$('inspectChord').onclick=()=>inspect('chord')
function inspect(proof){
	const list=proof==='chord'?chordSites(current().graph):current().graph.heads.filter(h=>h[proof])
	if(!list.length)return
	selected=list[(list.indexOf(selected)+1)%list.length]
	$('heads').checked=true
	show('overlay')
	zoom(Math.max(scale,2))
	const paper=$('paper').getBoundingClientRect(),box=viewport.getBoundingClientRect()
	viewport.scrollBy(paper.left-box.left+selected.x*scale-viewport.clientWidth/2,
		paper.top-box.top+selected.y*scale-viewport.clientHeight/2)
}
function draw(){
	const c=$('marks').getContext('2d')
	c.clearRect(0,0,source.width,source.height)
	const g=current()?.graph
	const chordCount=chordSites(g).length
	$('inspectChord').hidden=!chordCount
	if(chordCount)$('inspectChord').textContent='Compară capetele din acorduri ('+chordCount+') →'
	const count=g?.heads.filter(h=>h.rowProof).length
	const spaces=g?.spaceCut?.proposals.length
	const whiteCount=g?.whiteBand?.proposals.length
	$('inspectWhite').hidden=!whiteCount
	if(whiteCount)$('inspectWhite').textContent='Vezi dovada din hârtie ('+whiteCount+') →'
	$('inspectSpace').hidden=!spaces
	if(spaces)$('inspectSpace').textContent='Vezi capetele între linii ('+spaces+') →'
	$('inspectRow').hidden=!count
	if(count)$('inspectRow').textContent='Vezi capetele traversate de linii ('+count+') →'
	$('info').textContent=g?g.signals.length+' semnale în graf. Selectează un cap sau un simbol pentru a-i vedea legăturile.':'Încarcă o pagină sau alege un exemplu din V1.'
	if(mode==='white')return describeWhite()
	$('hint').textContent='Trage pagina pentru deplasare · Click pe un cap sau simbol'
	if(!g||mode!=='overlay')return
	const peers=new Set()
	const sign=selected?.paths?selected:null
	const stems=new Set(sign?g.heads.filter(h=>sign.heads.includes(h.id)).flatMap(h=>h.stems):selected?.stems)
	const beams=g.beams.filter(b=>b.stems?.some(id=>stems.has(id)))
	const related=new Set(beams.flatMap(b=>b.stems))
	for(const id of stems)related.add(id)
	if(sign){
		$('info').textContent=[sign.kind+' #'+sign.id,'Capete asociate '+(sign.heads.map(i=>'#'+i).join(', ')||'—'),sign.note].filter(Boolean).join('\n')
	}else if(selected){
		const h=selected,signs=g.signs.filter(s=>s.heads.includes(h.id))
		const issues=g.signals.filter(t=>t.heads?.includes(h.id)||t.stems?.some(id=>stems.has(id)))
		const intervals=[]
		for(const step of g.staffSteps?.steps||[]){
			const [a,b]=step.heads
			if(a!==h.id&&b!==h.id)continue
			intervals.push('#'+a+' → #'+b+' · '+describeSteps(step.deltas))
		}
		for(const block of g.staffSteps?.chords||[]){
			const pairs=block.comparisons.filter(t=>t.heads.includes(h.id))
			if(!pairs.length)continue
			intervals.push('Comparație între evenimente'+(block.partial?' · poziții incomplete':'')+' · voce nedeterminată')
			for(const {heads:[a,b],deltas} of pairs){
				peers.add(a===h.id?b:a)
				intervals.push('#'+a+' → #'+b+' · '+describeSteps(deltas))
			}
			const t=block.translation
			if(!t)continue
			if(t.conflict)intervals.push('Pozițiile celor două acorduri sunt incompatibile.')
			else if(!t.shifts.length)intervals.push('Acordurile au intervale interne diferite.')
			else intervals.push('Deplasare comună în pași (+ în jos) '+t.shifts.join(', ')+(t.canDiffer?' · sunt posibile și deplasări diferite.':' · aceeași pentru toate capetele.'))
		}
		for(const group of g.staffSteps?.components||[]){
			const i=group.heads.indexOf(h.id)
			if(i<0)continue
			if(group.conflict)intervals.push('Conflict între pozițiile capetelor din acord.')
			else intervals.push('Poziții compatibile cu ordinea din acord · '+group.values[i].join(', '))
		}
		if(g.spaceCut?.unresolved.some(p=>p.head===h.id)){
			intervals.push('Hârtia separă capul de o singură linie. Poziția rămâne deschisă.')
		}
		if(g.whiteBand?.unresolved.some(p=>p.head===h.id)){
			intervals.push('Regiunea albă localizează semnul. Identitatea de cap nu are confirmare independentă.')
		}
		for(const review of [g.paperRow,g.coreRow,g.spaceCut,g.whiteBand]){
			for(const p of review?.conflicts||[])if(p.head===h.id){
				intervals.push('Conflict cu pozițiile anterioare la pasul '+p.index+'. Propunerea nu a fost aplicată.')
			}
		}
		for(const group of g.chordOrder?.groups||g.whiteBand?.chordOrder.groups||[]){
			if(!group.heads.includes(h.id))continue
			if(group.conflict){intervals.push('Ordinea capetelor contrazice pozițiile propuse.');continue}
			for(const {i,j,deltas} of group.pairs){
				const a=group.heads[i],b=group.heads[j]
				if(a!==h.id&&b!==h.id)continue
				intervals.push('Față de #'+(a===h.id?b:a)+' · diferențe posibile în pași de portativ '+deltas.join(', '))
			}
		}
		$('info').textContent=[
			'Cap #'+h.id+' · portativ '+(h.staff+1),
			'Tije '+(h.stems.map(i=>'#'+i).join(', ')||'—')+' · Grinzi '+(beams.map(b=>'#'+b.id).join(', ')||'—'),
			'Semne asociate '+(signs.map(s=>s.kind).join(', ')||'—'),
			h.whiteProof?'Poziție condiționată '+h.whiteProof.index+' · regiunea albă #'+h.whiteProof.region+' încadrează capul. '+(h.whiteProof.mass!==undefined?'Pată proprie de cerneală.':
				h.whiteProof.crossing?'Traseul roz ajunge la tija #'+h.whiteProof.crossing.stem+' care traversează linia până la un capăt liber.':
				h.whiteProof.island?.adjacent!==undefined?'Insula roz și capătul tijei din regiunea vecină #'+h.whiteProof.island.adjacent+' sunt separate de o linie. Asocierea rămâne neverificată.':
				h.whiteProof.island?'Insula roz este izolată. Legătura cu tija rămâne neverificată.':
				h.whiteProof.terminal?'Traseul roz leagă punctul capului de un capăt liber al tijei #'+h.whiteProof.terminal.stem+'.':
				'Legat prin grindă de capul #'+h.whiteProof.links[0].anchor+(h.whiteProof.links[0].anchorMass!==undefined?' cu pată proprie.':' cu poziție unică.')):
			h.spaceProof?.enclosure?'Poziție condiționată '+h.spaceProof.index+' · spațiul '+((h.spaceProof.index+1)/2)+'. Patru contacte distincte leagă aceeași pată de liniile vecine. Sunt marcate cu galben.':
			h.spaceProof?'Poziție condiționată '+h.spaceProof.index+' · spațiul '+((h.spaceProof.index+1)/2)+'. Segmentele turcoaz indică hârtia liberă dintre cap și liniile marcate cu galben.':
			h.rowProof?.outer?'Poziție condiționată '+h.rowProof.index+' · linia exterioară marcată cu galben trece prin punctul capului și continuă de ambele părți.':
			h.rowProof?.interlaced?'Poziție condiționată '+h.rowProof.index+' · linia '+(1+h.rowProof.index/2)+'. Contactele liniei (galben) încadrează lobii de cerneală (roz).':
			h.rowProof?.end?'Poziție condiționată '+h.rowProof.index+' · linia '+(1+h.rowProof.index/2)+' traversează punctul capului. Tija se termină la contactul roz. Cele două contacte ale liniei sunt galbene.':
			h.rowProof?.lobes?'Poziție condiționată '+h.rowProof.index+' · linia '+(1+h.rowProof.index/2)+' trece prin punctul capului plin. Lobii de cerneală sunt de ambele părți.':
			h.rowProof?'Poziție condiționată '+h.rowProof.index+' · linia '+(1+h.rowProof.index/2)+' separă două regiuni închise. Porțiunea comună este marcată cu galben.':
			h.positions?.length?'Poziții posibile '+h.positions.join(', ')+' (0 = prima linie, pas în jos)':'Poziție nedecisă',
			...intervals,
			...issues.map(t=>t.note||t.kind)
		].join('\n')
	}
	c.lineCap='round'
	c.lineJoin='round'
	const unit=Math.max(1,1/scale)
	for(const [k,,color] of layers){
		if(!$(k).checked)continue
		c.strokeStyle=color
		for(const obj of g[k]){
			const linked=k==='heads'?obj===selected||sign?.heads.includes(obj.id)||obj.stems.some(i=>related.has(i)):
				k==='stems'?related.has(obj.id):k==='beams'?beams.includes(obj):k==='signs'&&(sign?obj===sign:obj.heads.includes(selected?.id))
			c.globalAlpha=selected&&!linked ? .11 : .88
			c.lineWidth=unit*(k==='beams'?3.4:1.9)
			c.beginPath()
			if(k==='heads')c.arc(obj.x,obj.y,Math.max(11,4.4*unit),0,2*Math.PI)
			else if(obj.paths){
				for(const path of obj.paths)path.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
			}else{
				c.moveTo(obj.x1,obj.y1)
				c.lineTo(obj.x2,obj.y2)
			}
			c.stroke()
		}
	}
	c.globalAlpha=1
	const mark=([x,y],color)=>{
		c.fillStyle=color
		c.beginPath()
		c.arc(x,y,1.8*unit,0,Math.PI*2)
		c.fill()
	}
	if(peers.size&&$('heads').checked){
		c.save()
		c.strokeStyle='#693dcc'
		c.fillStyle='#452196'
		c.font='bold '+(12*unit)+'px sans-serif'
		c.lineWidth=2*unit
		for(const p of g.heads)if(peers.has(p.id)){
			const radius=Math.max(11,5*unit)
			c.beginPath()
			c.arc(p.x,p.y,radius,0,2*Math.PI)
			c.stroke()
			c.fillText('#'+p.id,p.x+radius,p.y-radius)
		}
		c.restore()
	}
	if((selected?.spaceProof||selected?.whiteProof)&&$('heads').checked){
		const proof=selected.spaceProof||selected.whiteProof
		if(proof.island){
			if(proof.island.point)mark(proof.island.point,'#ff408d')
			c.fillStyle='#ff408d'
			for(const [x,y] of proof.island.boundary)c.fillRect(x-unit/2,y-unit/2,1+unit,1+unit)
		}
		const trace=proof.terminal||proof.crossing
		if(trace){
			c.strokeStyle='#ff408d'
			c.lineWidth=2*unit
			c.beginPath()
			trace.path.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
			c.stroke()
			mark(trace.path.at(-1),'#ff408d')
		}
		for(const p of proof.enclosure?.ports.flat()||[])mark(p,'#ffb300')
		for(const path of proof.cuts){
			for(const [pixels,color] of [[path.paper,'#00b8a2'],[path.row,'#ffb300']]){
				c.fillStyle=color
				for(const [x,y] of pixels)c.fillRect(x-unit/2,y-unit/2,1+unit,1+unit)
			}
		}
	}
	if(selected?.rowProof&&$('heads').checked){
		c.strokeStyle='#ffae00'
		c.lineWidth=2*unit
		const proof=selected.rowProof.interlaced
		if(proof){
			for(const port of proof.ports)for(const p of port.pixels)mark(p,'#ffb300')
			for(const span of proof.spans)for(const p of span.lobes)mark(p,'#ff408d')
		}
		const end=selected.rowProof.end
		if(end){
			for(const port of end.row)for(const p of port.pixels)mark(p,'#ffb300')
			for(const p of end.shaft.pixels)mark(p,'#ff408d')
		}
		for(const path of selected.rowProof.sharedPaths){
			c.beginPath()
			path.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
			c.stroke()
		}
	}
}
function show(m){
	if(m==='white'&&!ready)return
	mode=m
	for(const id of ['original','mask','white','overlay'])$(id).classList.toggle('selected',m===id)
	$('sheet').getContext('2d').drawImage(m==='white'||m==='mask'||(m==='overlay'&&$('sample').value!=='')?copy:source,0,0)
	if(m==='white')requestWhite()
	draw()
}
for(const id of ['original','mask','white','overlay'])$(id).onclick=()=>show(id)
function reset(){
	controller?.abort()
	controller=null
	frames=[]
	live=true
	selected=null
	historyBar.value=historyBar.max=0
	for(const [k] of layers)$(k+'Count').textContent='–'
	for(const id of ['stage','counter','frame','staff','delta'])$(id).textContent=''
	$('progress').value=0
	$('time').textContent='0,0 s'
	$('save').disabled=true
	$('run').textContent='Pornește analiza'
	$('run').disabled=!ready
	$('status').textContent='Pregătit pentru analiză'
	draw()
}
function convert(){
	clearWhite()
	if(!ready)return
	reset()
	const cut=+$('threshold').value,dark=$('ink').value==='dark'
	$('value').textContent=cut
	const c=copy.getContext('2d'),image=c.createImageData(copy.width,copy.height)
	mask=new Uint8Array(gray.length)
	for(let i=0;i<gray.length;i++){
		mask[i]=(gray[i]<=cut)===dark?255:0
		image.data[4*i]=image.data[4*i+1]=image.data[4*i+2]=255-mask[i]
		image.data[4*i+3]=255
	}
	c.putImageData(image,0,0)
	show('mask')
}
$('auto').onclick=()=>{$('threshold').value=threshold;convert()}
$('threshold').oninput=$('ink').onchange=convert
// Histogram threshold for the working copy only.
function otsu(hist,n){
	let sum=hist.reduce((v,count,i)=>v+i*count,0),left=0,total=0,best=-1,cut=127
	for(let i=0;i<255;i++){
		left+=hist[i]
		total+=i*hist[i]
		if(!left||left===n)continue
		const variance=(n*total-left*sum)**2/(left*(n-left))
		if(variance>best){best=variance;cut=i}
	}
	return cut
}
function display(){
	const f=current()
	if(!f)return
	selected=null
	$('frame').textContent=f.step+' · '+f.name
	$('staff').textContent=f.graph.staves+(f.graph.staves===1?' portativ':' portative')
	const diffs=f.values.map((n,i)=>n-frames[0].values[i])
	$('delta').textContent='Față de primul cadru · '+(diffs.map((n,i)=>n?(n>0?'+':'')+n+' '+layers[i][1].toLowerCase():'').filter(Boolean).join(', ')||'aceleași totaluri')
	for(const [k] of layers)$(k+'Count').textContent=f.graph[k].length
	draw()
}
historyBar.oninput=()=>{live=historyBar.value===historyBar.max;display()}
$('last').onclick=()=>{live=true;historyBar.value=historyBar.max;display()}
async function post(path,body,signal){
	const response=await fetch(path,{method:'POST',body,signal,headers:{'X-IDSR':'local'}})
	if(!response.ok)throw Error(await response.text())
	return response
}
async function run(){
	if(controller){controller.abort();return}
	reset()
	show('overlay')
	const job=controller=new AbortController(),start=performance.now()
	const tick=()=>{if(controller===job)$('time').textContent=((performance.now()-start)/1000).toFixed(1).replace('.',',')+' s'}
	const timer=setInterval(tick,100)
	$('run').textContent='Oprește analiza'
	$('status').textContent='Extrag traseele de cerneală…'
	try{
		const response=await post('/analyze?w='+source.width+'&h='+source.height,mask,job.signal)
		const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
		let buffer=''
		while(true){
			const {done,value}=await reader.read()
			if(controller!==job)return
			if(done)break
			const lines=(buffer+value).split('\n')
			buffer=lines.pop()
			for(const line of lines){
				if(!line)continue
				const f=JSON.parse(line)
				if(f.error)throw Error(f.error)
				$('progress').value=f.step/f.count
				$('stage').textContent=f.name
				$('counter').textContent=f.step+' / '+f.count
				$('status').textContent=f.step===f.count-1?'Verific relațiile și constrângerile…':'Urmăresc cerneala și legăturile…'
				if(f.graph){
					frames.push(f)
					historyBar.max=frames.length-1
					if(live){historyBar.value=historyBar.max;display()}
				}
			}
		}
		if(frames.at(-1)?.name!=='review')throw Error('Flux întrerupt. Rezultat incomplet.')
		const grouping=frames.at(-1).issues?.find(t=>t.kind==='ambiguous-groups')
		$('status').textContent=grouping?'Grupare ambiguă · '+grouping.fixed+' din '+grouping.total+' trasee cu grup determinat · ipoteze neverificate':'Analiză încheiată · ipoteze neverificate'
		$('save').disabled=false
	}catch(e){
		if(controller===job)$('status').textContent=job.signal.aborted?'Oprit · rezultat incomplet':e.message
	}finally{
		clearInterval(timer)
		if(controller===job){
			tick()
			controller=null
			$('run').textContent='Reia analiza'
		}
	}
}
$('run').onclick=run
$('save').onclick=()=>{
	const result={conditional:true,reconstructed:false,width:source.width,height:source.height,
		ink:$('ink').value,threshold:+$('threshold').value,...frames.at(-1)}
	const a=document.createElement('a')
	a.href=URL.createObjectURL(new Blob([JSON.stringify(result)],{type:'application/json'}))
	a.download='idsr-ipoteze.json'
	a.click()
	setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
async function rgba(canvas,c){
	// Read the composited bitmap directly where supported. Some browsers
	// perturb getImageData values even when the bitmap is uniform.
	if(typeof VideoFrame==='function'){
		const frame=new VideoFrame(canvas,{timestamp:0})
		try{
			const pixels=new Uint8Array(canvas.width*canvas.height*4)
			await frame.copyTo(pixels,{format:'RGBA'})
			return pixels
		}catch{
			// Older implementations may not support RGBA conversion.
		}finally{frame.close()}
	}
	return c.getImageData(0,0,canvas.width,canvas.height).data
}
async function load(file,auto=false){
	const id=++loadId
	clearWhite()
	ready=false
	reset()
	$('status').textContent='Deschid pagina…'
	$('paper').hidden=true
	$('dimensions').textContent=''
	if(file)$('sample').value=''
	$('filename').textContent=file?.name||''
	pdfFile=file?.type==='application/pdf'||/\.pdf$/i.test(file?.name)?file:null
	$('pdf').hidden=!pdfFile
	$('settings').open=!!file
	try{
		if(file?.size>32000000)throw Error('Fișierul depășește 32 MB.')
		if(file&&!pdfFile&&!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Alege PNG, JPG, WebP sau PDF.')
		const blob=pdfFile?await (await post('/pdf?page='+Number($('page').value),file)).blob():
			file||await (await fetch('/sample/'+$('sample').value)).blob()
		const img=await createImageBitmap(blob)
		if(id!==loadId){img.close();return}
		const ratio=Math.min(1,Math.sqrt(16000000/(img.width*img.height)),16000/Math.max(img.width,img.height))
		const w=Math.max(1,Math.floor(img.width*ratio)),h=Math.max(1,Math.floor(img.height*ratio))
		for(const canvas of [source,copy,$('sheet'),$('marks')]){
			canvas.width=w
			canvas.height=h
		}
		const c=source.getContext('2d')
		c.fillStyle='white'
		c.fillRect(0,0,w,h)
		c.drawImage(img,0,0,w,h)
		img.close()
		const pixels=await rgba(source,c),hist=new Uint32Array(256)
		if(id!==loadId)return
		gray=new Uint8Array(w*h)
		for(let i=0;i<gray.length;i++){
			gray[i]=Math.round(.299*pixels[4*i]+.587*pixels[4*i+1]+.114*pixels[4*i+2])
			hist[gray[i]]++
		}
		threshold=otsu(hist,w*h)
		$('threshold').value=threshold
		$('ink').value=hist.slice(0,threshold+1).reduce((a,b)=>a+b,0)>w*h/2?'light':'dark'
		$('dimensions').textContent=w+' × '+h+(ratio<1?' · copie redusă':pdfFile?' · PDF rasterizat':'')
		ready=true
		$('paper').hidden=false
		convert()
		show('overlay')
		fit()
		if(auto)await run()
	}catch(e){if(id===loadId)$('status').textContent=e.message}
}
function upload(file){if(file){$('page').value=1;load(file)}}
$('go').onclick=()=>load(pdfFile)
$('file').onchange=e=>{upload(e.target.files[0]);e.target.value=''}
document.ondragover=e=>{e.preventDefault();document.body.classList.add('drag')}
document.ondragleave=()=>document.body.classList.remove('drag')
document.ondrop=e=>{e.preventDefault();document.body.classList.remove('drag');upload(e.dataTransfer.files[0])}
$('sample').onchange=()=>load(null,true)
async function init(){
	const pages=await (await fetch('/samples')).json()
	const select=$('sample')
	select.add(new Option('Exemple MUSCIMA++ V1',''))
	select.options[0].disabled=true
	pages.forEach((p,i)=>select.add(new Option('V1  /  '+p.replace('CVC-MUSCIMA_','').replace('_D-ideal','').replace('_',' · '),i)))
	select.value=pages.findIndex(p=>p.includes('W-40'))
	if(!loadId)load(null,true)
}
init().catch(e=>{$('status').textContent=e.message})
