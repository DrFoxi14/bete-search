'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {parse}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const junctions=process.argv.includes('--junctions')
const stage=junctions?'junctions':'detached'
const {report,profile:{singleFull:c,overlap}}=require('../data/int-results/'+stage+'.json')
const root='data/muscima-pp/'
const labels={overlap:'măști suprapuse',adjacent:'măști vecine',separate:'măști separate'}
const source=junctions?{fork:'bifurcație',return:'revenire pe portativ',continuation:'trăsătură continuă',
	paired:'două trasee vecine',ledger:'joncțiune cu cinci brațe'}:{branch:'ramură la portativ',fork:'patru extremități',mass:'regiune cu două brațe'}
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
for(const {page,cases,heads,extensions} of report){
	if(!cases.length)continue
	const {byId}=parse(root+'mung/v2.0/data/annotations/'+page+'.xml')
	const path=root+'images/'+page+'.png',im=decodeGray(path)
	const name=page.replace('CVC-MUSCIMA_','').replace('_D-ideal','')
	const {res,relations}=require('../data/int-results/integral-'+stage+'/'+page+'.json')
	const pad=relations.frame.S
	images.push(`<image id="${name}" width="${im.width}" height="${im.height}" href="data:image/png;base64,${fs.readFileSync(path).toString('base64')}"/>`)
	for(const z of cases){
		const h=byId.get(z.head),s=byId.get(z.stem)
		const x=Math.min(h.left,s.left)-pad,y=Math.min(h.top,s.top)-pad
		const w=Math.max(h.left+h.w,s.left+s.w)+pad-x,t=Math.max(h.top+h.h,s.top+s.h)+pad-y
		let marks='',caption='Fără asociere nouă'
		if(z.found){
			const a=heads.find(a=>a.truth===h.id),b=extensions.find(b=>b.truth===s.id)
			assert(a&&b&&a.id===b.id)
			marks=`<g class="marks" fill="none" stroke="#50eac5" stroke-width="2"><circle cx="${a.xy[0]}" cy="${a.xy[1]}" r="${pad/2}"/><path d="M${b.from}L${b.to}"/></g>`
			if(junctions){
				const paths=[...a.route,...a.arms].map(i=>`<polyline points="${res.graph.edges[i].points.join(' ')}"/>`).join('')
				marks+=`<g class="paths" fill="none" stroke="#cf91ff" stroke-width="1.5">${paths}</g>`
			}
			caption=source[a.source]+' · '+b.hits+'/'+b.samples+' puncte pe tijă'
		}
		cards.push({found:z.found,html:`<article data-state="${z.found?'found':'open'}" data-mask="${z.mask}" data-beam="${z.beams.length?'yes':'no'}">
			<header><b>${name}</b> · cap #${h.id} · tijă #${s.id}</header>
			<svg viewBox="${x} ${y} ${w} ${t}"><use href="#${name}"/><path class="mask" d="${mask(h)+mask(s)}" stroke="#ffa549" fill="none"/>${marks}</svg>
			<footer><b>${caption}</b><br>${labels[z.mask]} · ${z.beams.length?'cu grindă':'fără grindă'}</footer></article>`})
	}
}
assert.equal(cards.length,c.total)
assert.equal(cards.filter(t=>t.found).length,c.recovered)
const html=`<!doctype html><html lang="ro"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>IDSR · Capete pline și tije</title>
<style>
body{max-width:1280px;margin:auto;padding:3vw;background:#10171e;color:#e3ebf2;font:16px/1.5 system-ui}
h1{font-size:clamp(28px,4vw,48px);margin:0}p{max-width:850px}small,b{color:#74e4c9}
nav{display:flex;position:sticky;top:0;gap:12px;padding:12px 0;background:#10171e;flex-wrap:wrap;align-items:center}
select{font:inherit;background:#25323d;color:inherit;padding:5px;border-radius:6px;border:1px solid #536775}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:16px}
article{background:#202d39;border-radius:10px;overflow:hidden}header,footer{padding:10px 12px;font-size:14px}
article svg{display:block;width:100%;height:265px;background:#070a0d}
body:has(#paths:not(:checked)) .paths,body:has(#marks:not(:checked)) .marks,body:has(#mask:not(:checked)) .mask{display:none}
[data-state=open] footer b{color:#c3ced7}
</style><body><small>MUSCIMA++ V1 · IDSR INTEGRAL · REFERINȚĂ ${junctions?'b2b71ce':'3dc8109'}</small>
<h1>${junctions?'Cerneală comună între cap și tijă':'Capete pline și tije omise împreună'}</h1>
${junctions?`<p><b>${overlap.recovered} din ${overlap.total} perechi cu pixeli comuni recuperate.</b> Filtrul inițial arată acest grup. Selectează „Orice contact” pentru toate cele ${c.total} de perechi analizate.</p>`:''}
<p><b>${c.recovered} din ${c.total} perechi recuperate.</b> Marcajele verzi arată ipotezele vizuale confirmate în evaluare. Imaginea originală rămâne intactă. Interpretarea muzicală nu a fost recalculată.</p>
<p>În adnotări, ${c.overlap} perechi au pixeli comuni, ${c.adjacent} au pixeli vecini și ${c.separate} au măști separate. Aceste categorii descriu măștile MuNG. Pot exista alte trasee de cerneală între simboluri.</p>
<nav><select aria-label="Rezultat" data-key="state"><option value="">Toate perechile</option><option value="found">Recuperate</option><option value="open">Rămase</option></select>
<select aria-label="Contact" data-key="mask"><option value="">Orice contact</option><option value="overlap" ${junctions?'selected':''}>Suprapuse</option><option value="adjacent">Vecine</option><option value="separate">Separate</option></select>
<select aria-label="Grindă" data-key="beam"><option value="">Toate grupurile</option><option value="yes">Cu grindă</option><option value="no">Fără grindă</option></select>
<label><input type="checkbox" checked id="marks"> IDSR</label><label style="color:#ffa549"><input type="checkbox" id="mask"> MuNG</label>${junctions?'<label style="color:#cf91ff"><input type="checkbox" id="paths"> Trasee</label>':''}<output>${junctions?overlap.total:c.total}</output></nav>
<svg style="position:absolute;width:0;height:0"><defs>${images.join('')}</defs></svg>
<main>${cards.sort((a,b)=>b.found-a.found).map(t=>t.html).join('')}</main>
<script>
const selectors=[...document.querySelectorAll('select')]
for(const s of selectors)s.onchange=()=>{
	let n=0
	for(const card of document.querySelectorAll('article')){
		card.hidden=selectors.some(t=>t.value&&t.value!==card.dataset[t.dataset.key])
		if(!card.hidden)n++
	}
	document.querySelector('output').textContent=n
}
selectors[0].onchange()
</script></body></html>`
fs.writeFileSync('data/int-results/'+stage+'.html',html)
