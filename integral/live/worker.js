'use strict'
const {fromInk}=require('../page-ink')
const {processPage,stages}=require('../page-engine')
const count=require('../page-sequence').sequence.length+stages.length+2
const issues=[]
let step=0,previous='',pixelFactor=1
function view({relations:r,res},review){
	const positions=new Map(review?.contactPosition.heads.map(h=>[h.head,h.indices]))
	const divided=new Map(review?.paperRow.proposals.map(p=>[p.head,{...p,
		sharedPaths:p.pairs.flatMap(pair=>pair.edges.map(i=>res.graph.edges[i].points))}]))
	for(const p of review?.coreRow.proposals||[]){
		divided.set(p.head,{...p,sharedPaths:p.paths.map(t=>t.points)})
	}
	for(const p of review?.outerRow.proposals||[]){
		divided.set(p.head,{...p,outer:true,sharedPaths:p.paths.map(t=>t.points)})
	}
	const white=new Map(review?.whiteBand.proposals.map(p=>[p.head,p]))
	const spaces=new Map(review?.spaceCut.proposals.map(p=>[p.head,p]))
	const segment=({id,x1,y1,x2,y2,heads,stems,beams,lineIds})=>{
		const paths=[x1,y1,x2,y2].every(Number.isFinite)?undefined:
			(lineIds||[]).map(i=>res.lines.find(l=>l.id===i)?.points).filter(Boolean)
		return {id,x1,y1,x2,y2,heads,stems,beams,paths}
	}
	const links=r.links?.accidentalHead||[]
	return {
		staves:r.staves.length,
		heads:r.heads.map(({id,x,y,staff,stems,source})=>({id,x,y,staff,stems,source,positions:positions.get(id),
			paperRow:divided.get(id)?.pairs?divided.get(id):undefined,rowProof:divided.get(id),spaceProof:spaces.get(id),whiteProof:white.get(id)})),
		stems:r.stems.map(segment),beams:r.beams.map(segment),bars:r.barlines.map(segment),
		signs:r.symbols.map(({id,kind,edges,note})=>({
			id,kind,note,heads:links.filter(l=>l.symbol===id).map(l=>l.head),
			paths:(edges||[]).map(i=>res.graph.edges[i]?.points).filter(Boolean)
		})),
		signals:r.signals.map(({kind,heads,stems,note})=>({kind,heads,stems,note})),
		ledger:review?.ledgerSpans.claims,paperRow:review?.paperRow,coreRow:review?.coreRow,spaceCut:review?.spaceCut,whiteBand:review?.whiteBand,chordOrder:review?.outerRow.chordOrder,staffSteps:review?.staffSteps
	}
}
function report(name,g,review){
	step++
	const r=g.relations
	const values=[r.heads.length,r.stems.length,r.beams.length,r.barlines.length,r.symbols.length]
	const frame=step<=2||step%25===0||step>=count-1||previous!==values.join()
	previous=values.join()
	process.stdout.write(JSON.stringify({step,count,name,issues,pixelFactor,
		values,
		graph:frame?require('./grid-view').projectView(view(g,review),pixelFactor):undefined})+'\n')
}
async function run(){
	const data=[]
	for await(const b of process.stdin)data.push(b)
	const raw={width:+process.argv[2],height:+process.argv[3],v:new Uint8Array(Buffer.concat(data))}
	const {image:im,factor}=require('../pixel-grid').grid(raw)
	pixelFactor=factor
	if(!im.v.includes(255)||!im.v.includes(0))throw Error('Uniform')
	const out=processPage(fromInk(im,report,'page',issue=>issues.push(issue)),im,report)
	const q=out.review
	let g=require('../score-review-graph').project(out.graph,q,im)
	for(const [module,key] of [['chord-row-continuation','chordContinuations'],['chord-contact-sharp','contactSharps'],['chord-ledger-span','ledgerSpans']]){
		g=require('../'+module).project(g,q[key],im)
	}
	report('review',g,{...q,paperRow:out.paperRow,coreRow:out.coreRow,spaceCut:out.spaceCut,whiteBand:out.whiteBand,outerRow:out.outerRow,staffSteps:out.staffSteps})
}
run().catch(e=>{
	if(!['Uniform','Unresolved sweep axis'].includes(e.message))console.error(String(e.stack).slice(0,800))
	process.stdout.write(JSON.stringify({error:e.message==='Uniform'?'Masca este uniformă. Verifică pragul și polaritatea.':
		e.message==='Unresolved sweep axis'?'Direcția portativelor rămâne nedecisă. Verifică masca paginii.':'Motorul nu a putut finaliza această pagină. Cadrele intermediare sunt incomplete.'})+'\n')
	process.exitCode=1
})
