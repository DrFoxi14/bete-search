'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {parse}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const staffCycle=process.argv.includes('--staff-cycle')
const cross=staffCycle||process.argv.includes('--cross')
const term=cross||process.argv.includes('--term')
const incidence=process.argv.includes('--incidence')
const stage=incidence?'incidence':staffCycle?'staff-cycle':cross?'cross':term?'term':process.argv.includes('--anchors')?'anchors':'groups'
const {report,profile:{groups:c}}=require('../data/int-results/'+stage+'.json')
const root='data/muscima-pp/'
const cards=[],images=[]
function mask(g){
	let d=''
	for(let y=0;y<g.h;y++)for(let x=0;x<g.w;x++){
		if(!g.mask[y*g.w+x])continue
		const a=x
		while(x+1<g.w&&g.mask[y*g.w+x+1])x++
		d+='M'+(g.left+a)+' '+(g.top+y+0.5)+'h'+(x-a+1)
	}
	return d
}
for(const row of report){
	const {page,heads,extensions,beamEvidence,corrections}=row
	const components=incidence?row.beamGroups:row.components
	if(!components.length)continue
	const {byId}=parse(root+'mung/v2.0/data/annotations/'+page+'.xml')
	const path=root+'images/'+page+'.png',im=decodeGray(path)
	const name=page.replace('CVC-MUSCIMA_','').replace('_D-ideal','')
	const {res,relations}=require('../data/int-results/integral-'+stage+'/'+page+'.json')
	const pad=relations.frame.S
	images.push(`<image id="${name}" width="${im.width}" height="${im.height}" href="data:image/png;base64,${fs.readFileSync(path).toString('base64')}"/>`)
	for(const g of components){
		const all=[...g.heads,...g.stems,...g.beams].map(i=>byId.get(i))
		const x=Math.min(...all.map(t=>t.left))-pad,y=Math.min(...all.map(t=>t.top))-pad
		const w=Math.max(...all.map(t=>t.left+t.w))+pad-x,h=Math.max(...all.map(t=>t.top+t.h))+pad-y
		const found=g.after.complete,local=heads.filter(z=>g.heads.includes(z.truth))
		const recovered=incidence?g.targets.length:g.targets.filter(i=>g.after.stems.includes(i)).length
		const extra=incidence?0:local.length-recovered
		const fixes=cross?corrections.filter(t=>g.stems.includes(t.stem)):[]
		const previous=[...local,...fixes].flatMap(t=>t.previous?[t.previous]:[])
		for(const t of fixes)if(cross&&t.existingHead!==undefined){
			const change=require('../data/int-results/integral-'+stage+'/'+page+'.changes.json').find(z=>z.relink?.head===t.existingHead)
			if(change){
				const {arm,shaft,retired}=change.previous
				previous.push({stem:arm,heads:[retired]},{stem:shaft,heads:[]})
			}
		}
		const old=term?previous.map(({stem:s,heads})=>{
			return `<path d="M${s.x1},${s.y1}L${s.x2},${s.y2}"/>`+
				heads.map(h=>`<circle cx="${h.x}" cy="${h.y}" r="${pad/2}"/>`).join('')
		}).join(''):''
		const corrected=fixes.map(t=>{
			const h=relations.heads.find(v=>v.id===(t.head??t.existingHead))
			const s=relations.stems.find(v=>v.id===h.stems[0])
			return `<circle cx="${h.x}" cy="${h.y}" r="${pad/2}"/><path d="M${s.x1},${s.y1}L${s.x2},${s.y2}"/>`
		}).join('')
		const marks=corrected+local.map(z=>{
			const s=extensions.find(t=>t.id===z.id)
			return `<circle cx="${z.xy[0]}" cy="${z.xy[1]}" r="${pad/2}"/><path d="M${s.from}L${s.to}"/>`
		}).join('')
		const beams=beamEvidence.filter(b=>b.masks.some(([i,n])=>n&&g.beams.includes(i)))
			.flatMap(b=>cross?relations.beams.find(t=>t.id===b.beamId).lineIds:[b.line])
			.map(id=>`<polyline points="${res.lines.find(l=>l.id===id).points.join(' ')}"/>`).join('')
		const labels={heads:'Capete',stems:'Tije',beams:'Grinzi',hs:'Cap–tijă',sb:'Tijă–grindă'}
		const counts=Object.entries(labels).map(([k,v])=>`<span>${v}<br><b>${g.before[k].length} → ${g.after[k].length}</b> / ${g[k].length}</span>`).join('')
		const gaps=cross?[...g.disjoint.headStem,...g.disjoint.stemBeam]:[]
		const diagnostic=cross&&!found?'<br>'+(gaps.length?'Măști fără pixeli comuni · '+gaps.map(a=>a.join('–')).join(', '):'Toate măștile legate au pixeli comuni'):''
		cards.push({found,html:`<article data-state="${found?'done':'open'}">
			<header>${name} <strong>${found?'Complet':'Incomplet'} · +${recovered}/${g.targets.length}${extra?' · +'+extra+' în afara lotului':''}</strong></header>
			<svg viewBox="${x} ${y} ${w} ${h}" aria-label="Grupul cu tijele ${g.stems}">
				<use href="#${name}"/><path class="mask" d="${all.map(mask).join('')}" stroke="#ffae49" fill="none" opacity=".8"/>
				${old?`<g class="old" stroke="#f488b3" fill="none" stroke-width="2">${old}</g>`:''}
				<g class="marks" fill="none" stroke="#4cf4cf" stroke-width="2">${marks}${beams}</g>
			</svg>
			<section>${counts}</section><footer>${incidence?'Grinzi recuperate':'Tije căutate'} în MuNG · ${g.targets.join(', ')}${diagnostic}</footer></article>`})
	}
}
assert.equal(cards.length,incidence?report.flatMap(t=>t.beamGroups).length:c.total)
const html=`<!doctype html><html lang="ro"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>IDSR · Grupuri cu grinzi</title><style>
body{background:#101820;color:#edf3f7;font:16px system-ui;margin:4vw auto;padding:0 4vw;max-width:1220px}
h1{font-size:clamp(24px,4vw,48px);letter-spacing:-.04em;margin:.4em 0}p,footer,section{color:#bac9d6}
nav{display:flex;flex-wrap:wrap;gap:20px;align-items:center;background:#101820;position:sticky;top:0;padding:16px 0}
select{font:inherit;background:#253643;color:white;border:0;border-radius:6px;padding:8px}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,480px),1fr));gap:20px}
article{background:#1b2834;border-radius:12px;overflow:hidden}header,section,footer{padding:14px}
section{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:14px}b{color:white}
strong{float:right}label:first-of-type,[data-state=done] strong{color:#4cf4cf}label:last-of-type{color:#ffae49}
footer{padding-top:0;font-size:13px}article svg{width:100%;height:280px;background:black}
.hideMarks .marks,.hideMask .mask{display:none}${term?'.hideOld .old{display:none}':''}</style>
<body class="hideMask${term?' hideOld':''}"><svg width="0" height="0"><defs>${images.join('')}</defs></svg>
IDSR &nbsp; / &nbsp; MUSCIMA++ V1
<h1>${incidence?report.flatMap(t=>t.beams).length+' grinzi recuperate în '+cards.length+' grupuri':c.recovered+' din '+c.targets+' de perechi recuperate'}</h1>
<p>${incidence?'Comparația include grupurile completate pornind de la tije și capete deja localizate. Valorile arată rezultatele înainte → după / total.':`${c.complete} din ${c.total} de grupuri complete. Fiecare fișă arată câte perechi căutate au fost recuperate, apoi rezultatele întregului grup înainte → după / total.`}</p>
<nav><select${incidence?' hidden':''} aria-label="Stare"><option value="">Toate grupurile</option><option value="done">Complete</option><option value="open">Incomplete</option></select>
<label><input type="checkbox" checked data-hide="hideMarks"> ${term?'Corecții':'Adăugiri'} IDSR</label>${term?'<label style="color:#f488b3"><input type="checkbox" data-hide="hideOld"> Poziții vechi</label>':''}
<label><input type="checkbox" data-hide="hideMask"> Măști MuNG</label></nav>
<main>${cards.sort((a,b)=>b.found-a.found).map(t=>t.html).join('')}</main>
<script>
const filter=document.querySelector('select')
function update(){
	for(const a of document.querySelectorAll('article'))a.hidden=!!filter.value&&filter.value!==a.dataset.state
	for(const box of document.querySelectorAll('input'))document.body.classList.toggle(box.dataset.hide,!box.checked)
}
document.addEventListener('change',update)
update()
</script></body></html>`
assert(!/undefined|NaN/.test(html.replace(/base64,[^"]+/g,'')))
fs.writeFileSync('data/int-results/'+stage+'.html',html)
