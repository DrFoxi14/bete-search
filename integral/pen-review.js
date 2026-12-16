'use strict'
const fs=require('node:fs')
const {draw,extract}=require('./pen-scenes')
const {motifs}=require('./pen-motifs')
const {select}=require('./pen-ownership')
const cases=[['Linie și cerc','single',true,0],['Cap plin','single',false,0],['Două optimi','pair',false,0],
	['Grindă ascendentă','pair',false,-30],['Grindă descendentă','pair',false,15],['Steag','flag',false,0],['Fără grindă','split',false,0]]
const cards=[]
for(const width of [3,5,7])for(let turn=0;turn<4;turn++)for(const [title,kind,open,slope] of cases){
	const scene=draw(kind,{open,slope,width,turn}),{res,relations}=extract(scene)
	const {v,size}=scene
	const raw=motifs(res,relations.staves,{width:size,height:size,v})
	const lines=new Map(res.graph.edges.map(e=>[e.id,e.points.map(p=>p.join(',')).join(' ')]))
	let path=''
	for(let y=0;y<size;y++)for(let x=0;x<size;x++){
		if(!v[y*size+x])continue
		const left=x
		while(x<size&&v[y*size+x])x++
		path+='M'+left+' '+y+'h'+(x-left)+'v1H'+left+'Z'
	}
	const mark=(t,color)=>t.edges.map(id=>'<polyline points="'+lines.get(id)+'" stroke="'+color+'"/>').join('')
	function overlay(m,cls){
		const heads=m.notes.map(n=>'<circle cx="'+n.x+'" cy="'+n.y+'" r="14" stroke="#009c81"/>').join('')
		const paths=m.notes.map(n=>mark(n,'#2082ff')).join('')+m.pairs.map(t=>mark(t,'#ff852a')).join('')+m.flags.map(t=>mark(t,'#e73582')).join('')
		return '<g class="'+cls+'" fill="none" stroke-width="2.5">'+paths+heads+'</g>'
	}
	const chosen=select(res,relations.staves,raw)
	const legend=(m,cls)=>'<small class="'+cls+'">Propuneri · '+m.notes.length+' cap–tijă · '+m.pairs.length+' grinzi · '+m.flags.length+' steaguri</small>'
	cards.push('<article data-id="'+width+'-'+turn+'"><b>'+title+'</b><svg viewBox="0 0 320 320"><path fill="#19263c" d="'+path+'"/>'+overlay(chosen,'chosen')+overlay(raw,'all')+'</svg>'+legend(chosen,'chosen')+legend(raw,'all')+'</article>')
}
const html=`<!doctype html><html lang="ro"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>IDSR · Traseele pixului</title>
<style>body{background:#eff3f7;color:#19263c;font:16px system-ui;margin:4vw}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:16px}article{background:white;border-radius:12px;padding:18px}svg{display:block;width:100%}select,label{font:inherit;margin:5px 12px 5px 0}small{color:#4a5669}.raw g,.raw small,.before .chosen,body:not(.before) .all{display:none}p{line-height:1.55}</style>
<h1>IDSR · Traseele pixului</h1><p>84 de desene sintetice cu portativ intact. Titlurile descriu desenul de intrare. Contururile colorate arată traseele selectate. Poți compara selecția cu toate ipotezele inițiale.</p>
<label>Pix <select id="pen"><option>3</option><option selected>5</option><option>7</option></select></label>
<label>Rotație <select id="turn"><option value="0">0°</option><option value="1">90°</option><option value="2">180°</option><option value="3">270°</option></select></label>
<label><input type="checkbox" id="before"> Toate ipotezele inițiale</label>
<label><input type="checkbox" id="raw"> Doar cerneala originală</label>
<p><b style="color:#00725e">Cap</b> · <b style="color:#175fb8">Tijă</b> · <b style="color:#b24c00">Grindă</b> · <b style="color:#ba1d63">Steag</b></p>
<main>${cards.join('')}</main><script>
function update(){
	const key=document.querySelector('#pen').value+'-'+document.querySelector('#turn').value
	for(const t of document.querySelectorAll('article'))t.hidden=t.dataset.id!==key
	document.body.classList.toggle('before',document.querySelector('#before').checked)
	document.body.classList.toggle('raw',document.querySelector('#raw').checked)
}
document.addEventListener('change',update)
update()
</script></html>`
fs.writeFileSync('data/int-results/pen-review.html',html)
