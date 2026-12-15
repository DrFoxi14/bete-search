'use strict'
const fs=require('fs')
const {summary,totals:[a,b]}=require('../data/int-results/shared.json')
const {parse}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const delta=k=>b[k]-a[k]
let html=`<!doctype html><html lang="ro"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>IDSR · Cerneală comună</title><style>
*{box-sizing:border-box}body{margin:0;color:#e5efee;background:#141a21;font:16px/1.5 system-ui}
main{max-width:1180px;margin:auto;padding:3vw}h1{font-size:clamp(28px,4vw,48px);margin:8px 0}
small{color:#7edbc2;letter-spacing:2px}p{color:#c1cdcf;max-width:850px}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,295px),1fr));gap:18px}
article{border-radius:12px;overflow:hidden;background:#222d38}article div{padding:10px 16px}
svg{display:block;width:100%;height:265px;background:#070a0d}article b{color:#95e3d2}
label{position:sticky;top:0;display:block;padding:15px 0;background:#141a21;z-index:1}
input{accent-color:#7edbc2}main:has(input:not(:checked)) .overlay{display:none}
</style><main><small>MUSCIMA++ V1 · D5 + INTEGRAL</small><h1>Cerneala comună</h1>
<p>În plus față de D5, evaluatorul a găsit ${delta('heads')} capete, ${delta('stems')} tije și ${delta('beams')} grinzi. S-au recuperat ${delta('headStem')} legături cap–tijă și ${delta('stemBeam')} legături tijă–grindă. Duratele nu au fost recalculate.</p>
<label><input type="checkbox" checked> Arată marcajele &nbsp; · &nbsp; <span style="color:#67e7c2">localizare / traseu nou</span> &nbsp; · &nbsp; <span style="color:#ffb668">tijă separată</span></label>`
const cards=[[],[]]
for(const row of summary){
	const {page:p}=row
	if(!row.heads.length&&!row.beams.length)continue
	const base='data/muscima-pp/'
	const file=base+'images/'+p+'.png'
	const im=decodeGray(file)
	const {res,relations:r}=require('../data/muscima-pp/out/D5/'+p+'.json')
	const {byId}=parse(base+'mung/v2.0/data/annotations/'+p+'.xml')
	const png=fs.readFileSync(file).toString('base64')
	const name=p.replace('CVC-MUSCIMA_','').replace('_D-ideal','')
	html+=`<svg style="position:absolute;width:0;height:0"><defs><image id="${name}" width="${im.width}" height="${im.height}" href="data:image/png;base64,${png}"/></defs></svg>`
	const card=(group,id,box,marks,caption)=>{
		cards[group].push(`<article><div><b>${name}</b> · MuNG #${id}</div><svg viewBox="${box.join(' ')}"><use href="#${name}"/><g class="overlay" fill="none" stroke="#38e6ba" stroke-width="2">${marks}</g></svg><div>${caption}</div></article>`)
	}
	for(const h of row.heads){
		const s=r.stems.find(s=>s.id===h.stem)
		const {x1,y1,x2,y2}=res.lines.find(l=>l.id===s.lineId).seg
		const [x,y]=h.xy,pad=r.frame.S
		const box=[Math.min(x1,x2,x)-pad,Math.min(y1,y2,y)-pad,Math.max(x1,x2,x)+pad,Math.max(y1,y2,y)+pad]
		box[2]-=box[0];box[3]-=box[1]
		card(0,h.reference,box,`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#ff9a37"/><circle cx="${x}" cy="${y}" r="${pad/2}"/><circle cx="${x}" cy="${y}" r="1"/>`,`Tija D5 #${s.id} · punct (${x}, ${y})`)
	}
	for(const id of row.beams){
		const g=byId.get(id),pad=r.frame.S
		const ids=[...new Set(row.bridges.map(c=>c.line))]
		const marks=ids.map(i=>res.lines.find(l=>l.id===i).points.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1" stroke-width="1"/>`).join('')).join('')
		card(1,id,[g.left-pad,g.top-pad,g.w+2*pad,g.h+2*pad],marks,'Trăsătura D5 #'+ids.join(', '))
	}
}
html+='<h2>Capete recuperate</h2><section>'+cards[0].join('')+'</section><h2>Grinzi recuperate</h2><section>'+cards[1].join('')+'</section><p>Cercurile indică pozițiile evaluate, nu contururile capetelor. Traseele provin din predicții. Adnotările servesc la verificare și la încadrarea grinzilor.</p></main></html>'
fs.writeFileSync('data/int-results/shared.html',html)
