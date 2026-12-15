'use strict'
const fs=require('fs')
const loops=process.argv.includes('--loops')
const pairs=loops||process.argv.includes('--pairs')
const stage=loops?'loops':pairs?'pairs':'continuity'
const {report,sum:[a,b]}=require('../data/int-results/'+stage+'.json')
const {parse}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const delta=k=>b[k]-a[k]
let html=`<!doctype html><html lang="ro"><meta charset="utf-8"><title>IDSR · Continuitate pe V1</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
body{margin:0 auto;padding:3vw;max-width:1220px;color:#e5efee;background:#141a21;font:16px/1.5 system-ui}
h1{font-size:clamp(28px,4vw,48px);margin:8px 0}small{color:#7edbc2;letter-spacing:2px}
p{color:#c1cdcf;max-width:850px}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:16px}
article{border-radius:12px;overflow:hidden;background:#222d38}article div{padding:10px 16px}
svg{display:block;width:100%;height:265px;background:#070a0d}article b{color:#95e3d2}
nav{position:sticky;top:0;padding:13px 0;background:#141a21;z-index:1;display:flex;flex-wrap:wrap;gap:12px}
a{color:#addbff}input{accent-color:#7edbc2}
body:has(#marks:not(:checked)) .overlay,body:has(#mask:not(:checked)) .truth{display:none}
h2{scroll-margin-top:100px}
</style><body><small>MUSCIMA++ V1 · IDSR INTEGRAL</small><h1>${loops?'Capete și tije recuperate împreună':pairs?'Legături în cerneala comună':'Continuitatea cernelii'}</h1>
<p>Față de ${loops?'83cbcb2':pairs?'c83fdc2':'a38b1b4'}, sunt ${delta('heads')} capete, ${delta('stems')} tije și ${delta('beams')===1?'o grindă':delta('beams')+' grinzi'} recuperate. Verificarea muzicală nu a fost reluată. Marcajele arată localizări și trasee, nu durate sau înălțimi muzicale.</p>
<nav><label><input id="marks" type="checkbox" checked> <span style="color:#67e7c2">Propunerea</span></label>
<label><input id="mask" type="checkbox"> <span style="color:#ffb668">Masca MuNG</span></label>
<a href="#heads">Capete</a><a href="#stems">Tije</a><a href="#beams">Grinzi</a>${loops?'':'<a href="#other">Alte prelungiri</a>'}</nav>`
const cards={heads:[],stems:[],beams:[],other:[]}
for(const row of report){
	const {page:p}=row
	if(!(row.heads.length||row.extensions.length||row.beamEvidence.length))continue
	const root='data/muscima-pp/'
	const {byId}=parse(root+'mung/v2.0/data/annotations/'+p+'.xml')
	const file=root+'images/'+p+'.png',im=decodeGray(file)
	const {res,relations:r}=require('../data/int-results/integral-'+stage+'/'+p+'.json')
	const name=p.replace('CVC-MUSCIMA_','').replace('_D-ideal','')
	html+=`<svg style="position:absolute;width:0;height:0"><defs><image id="${name}" width="${im.width}" height="${im.height}" href="data:image/png;base64,${fs.readFileSync(file).toString('base64')}"/></defs></svg>`
	const pad=r.frame.S
	function card(group,id,marks,caption){
		const g=byId.get(id)
		let mask=''
		for(let y=0;y<g.h;y++)for(let x=0;x<g.w;x++){
			if(!g.mask[y*g.w+x])continue
			const start=x
			while(x+1<g.w&&g.mask[y*g.w+x+1])x++
			mask+='M'+(g.left+start)+' '+(g.top+y)+'h'+(x-start+1)
		}
		cards[group].push(`<article><div><b>${name}</b> · MuNG #${id}</div><svg viewBox="${g.left-pad} ${g.top-pad} ${g.w+2*pad} ${g.h+2*pad}"><use href="#${name}"/><path class="truth" d="${mask}" stroke="#ff9a37" fill="none"/><g class="overlay" fill="none" stroke="#38e6ba" stroke-width="2">${marks}</g></svg><div>${caption}</div></article>`)
	}
	for(const z of row.heads){
		const [x,y]=z.mid
		const contour=(z.ring||[]).map(id=>`<polyline points="${res.graph.edges[id].points.join(' ')}"/>`).join('')
		card('heads',z.truth,`${contour}<circle cx="${x}" cy="${y}" r="${pad/2}"/><circle cx="${x}" cy="${y}" r="1"/>`,`Tija #${z.id} · ${pairs?pairLabel(z):z.mass===undefined?'contact dublu':z.anchors.length?'grup pe aceeași tijă':'patru ramuri'}`)
	}
	for(const z of row.extensions){
		const [x,y]=z.from,[u,v]=z.to
		card(row.stems.includes(z.truth)?'stems':'other',z.truth,`<line x1="${x}" y1="${y}" x2="${u}" y2="${v}"/><circle cx="${x}" cy="${y}" r="4"/>`,`${pairs?'Tijă':'Prelungire'} · ${z.hits}/${z.samples} puncte în mască`)
	}
	for(const z of row.beamEvidence){
		const [id,hits]=z.masks.slice().sort((a,b)=>b[1]-a[1])[0]||[]
		if(!hits)continue
		const marks=res.lines.find(l=>l.id===z.line).points.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1" stroke-width="1"/>`).join('')
		card('beams',id,marks,`Grup #${z.beamId} · ${hits}/${z.samples} puncte în mască`)
	}
}
for(const [key,title] of Object.entries({heads:'Capete recuperate',stems:'Tije recuperate',beams:'Grinzi recuperate',other:'Prelungiri pe tije deja găsite'})){
	if(loops&&!cards[key].length)continue
	html+=`<h2 id="${key}">${title} · ${cards[key].length}</h2><section>${cards[key].join('')}</section>`
}
fs.writeFileSync('data/int-results/'+stage+'.html',html+'</body></html>')

function pairLabel(z){
	if(z.ring)return z.chord?'buclă din acord':'buclă cu o singură tijă'
	if(z.direct)return 'contact direct și indirect'
	if(z.connector)return 'drum indirect'
	if(z.fragment!==undefined)return 'trăsătură comună'
	return 'pereche nouă'
}
