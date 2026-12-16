'use strict'
const assert=require('node:assert/strict')
const {draw,extract}=require('./pen-scenes')
const {motifs:raw,readings}=require('./pen-motifs')
const continuity=process.argv.includes('--continuity')
const junction=process.argv.includes('--junction'),wide=process.argv.includes('--wide')
const route=junction||process.argv.includes('--route')
const selection=route||continuity||process.argv.includes('--ownership')
const motifs=junction?require('./pen-junction').detect:route?require('./pen-route').detect:continuity?require('./pen-continuity').detect:selection?require('./pen-ownership').detect:raw
const cases=[['single',true,0],['single',false,0],['pair',false,0],['pair',false,-30],['pair',false,15],['flag',false,0],['split',false,0]]
const stress=process.argv.includes('--stress')
const stats=[]
for(const [kind,open,slope] of cases){
	const row={kind,open,slope,tests:0,hits:0,extra:0,exact:0}
	const variants=wide?[-30,30].flatMap(shift=>[-35,35].map(lean=>({shift,lean,width:5}))):stress?[-15,0,15].flatMap(shift=>[-21,21].map(lean=>({shift,lean,width:5}))):[3,5,7].map(width=>({width}))
	for(const {width,shift,lean} of variants)for(let turn=0;turn<4;turn++){
		const scene=draw(kind,{open,slope,width,turn,shift,lean}),{res,relations}=extract(scene)
		const {size,v,layers}=scene,original=v.slice()
		if(process.argv.includes('--terminal')){
			const input={res,relations},im={width:size,height:size,v}
			assert.deepEqual(require('./pen-flag-incidence').candidates(input,im),[])
			assert.deepEqual(require('./pen-twin-face').candidates(input,im),[])
			assert.deepEqual(require('./pen-ring-dot').candidates(input,im),[])
			assert.deepEqual(require('./pen-flag-pocket').candidates(input,im),[])
			assert.deepEqual(require('./pen-row-dot').candidates(input,im),[])
			assert.deepEqual(require('./pen-flag-chain').candidates(input,im),[])
			assert.deepEqual(require('./pen-flag-cell').candidates(input,im),[])
			assert.deepEqual(require('./pen-flag-shared-row').candidates(input,im),[])
			assert.deepEqual(require('./pen-flag-row-loop').candidates(input,im),[])
			assert.deepEqual(require('./pen-bar-reach').candidates(input,im),[])
			assert.deepEqual(require('./pen-bar-link').candidates(input,im),[])
			assert.deepEqual(require('./pen-shaft-end').candidates(input,im),[])
			assert.deepEqual(require('./pen-row-circuit').candidates(input,im),[])
			assert.deepEqual(require('./pen-interstaff-mark').candidates(input,im),[])
			assert.deepEqual(require('./pen-radial-mark').candidates(input,im),[])
			assert.deepEqual(require('./pen-row-stack').candidates(input,im),[])
			assert.deepEqual(require('./pen-row-bridge-rest').candidates(input,im),[])
			assert.deepEqual(require('./pen-bar-chain').candidates(input,im),[])
			assert.deepEqual(require('./pen-gap-turn').candidates(input,im),[])
			assert.deepEqual(require('./pen-cross-sign').candidates(input,im),[])
			assert.deepEqual(require('./pen-fork-turn').candidates(input,im),[])
			assert.deepEqual(require('./pen-row-bend').candidates(input,im),[])
			assert.deepEqual(require('./pen-loose-fork').candidates(input,im),[])
			assert.deepEqual(require('./pen-beam-cell').candidates(input,im),[])
			assert.deepEqual(require('./pen-opposed-tip').candidates(input,im),[])
			assert.deepEqual(require('./pen-flag-window').candidates(input,im),[])
			assert.deepEqual(require('./pen-paired-leaves').candidates(input,im),[])
			assert.deepEqual(require('./pen-flag-return-mass').candidates(input,im),[])
			assert.deepEqual(require('./pen-flat-neighbor').candidates(input,im),[])
			assert.deepEqual(require('./pen-beam-profile').candidates(input,im),[])
			assert.deepEqual(require('./pen-flag-review').candidates(input,im),[])
			assert.deepEqual(require('./pen-row-events').candidates(input,im),[])
			assert.deepEqual(require('./pen-rest-three-rows').candidates(input,im),[])
			assert.deepEqual(require('./pen-beam-end').candidates(input,im),[])
			assert.deepEqual(require('./pen-flag-pair').candidates(input,im),[])
			assert.deepEqual(require('./pen-group-review').candidates(input,im),[])
			assert.deepEqual(require('./pen-quarter-fork').candidates(input,im),[])
			assert.deepEqual(require('./pen-flag-triangle').candidates(input,im),[])
			assert.deepEqual(require('./pen-flag-return-row').candidates(input,im),[])
			assert.deepEqual(require('./pen-row-arc').candidates(input,im),[])
			assert.deepEqual(require('./pen-gap-return').candidates(input,im),[])
			assert.deepEqual(require('./pen-group-arm').candidates(input,im),[])
			assert.deepEqual(require('./pen-beam-seat').candidates(input,im),[])
			assert.deepEqual(require('./pen-row-turn').candidates(input,im),[])
			assert.deepEqual(require('./pen-rest-fork').candidates(input,im),[])
			assert.deepEqual(require('./pen-row-span').candidates(input,im),[])
			assert.deepEqual(require('./pen-row-hook').candidates(input,im),[])
			assert.deepEqual(require('./pen-row-ownership').candidates(input,im),[])
			assert.deepEqual(require('./pen-row-pair').candidates(input,im),[])
			assert.deepEqual(require('./pen-row-fork').candidates(input,im),[])
			assert.deepEqual(require('./pen-row-curl').candidates(input,im),[])
			assert.deepEqual(require('./pen-curl-levels').candidates(input,im),[])
			assert.deepEqual(require('./pen-row-rest-domain').candidates(input,im),[])
			for(const p of require('./pen-row-void').candidates(input,im)){
				assert(open)
				assert(relations.heads.find(h=>h.id===p.head).hollow)
			}
			assert.deepEqual(require('./pen-row-branch').candidates(input,im),[])
			assert.deepEqual(require('./pen-rest-row').candidates(input,im),[])
			assert.deepEqual(require('./pen-page-profile').candidates(input,im,{vars:[],independent:[]}),[])
			assert.deepEqual(require('./pen-rim-shaft').candidates(input,im),[])
			assert.deepEqual(require('./pen-mass-fill').candidates(input,im),[])
			assert.deepEqual(require('./pen-mass-ring').candidates(input,im),[])
			assert.deepEqual(require('./pen-ledger-ring').candidates(input,im),[])
			assert.deepEqual(require('./pen-space-ring').candidates(input,im),[])
			assert.deepEqual(require('./pen-bar-choice').candidates(input,im),[])
			for(const name of ['pen-flag-return','pen-flag-fork','pen-tip-carrier','pen-open-cell','pen-mass-pivot','pen-double-track','pen-inner-arm','pen-flag-eye','pen-flag-tail','pen-beam-rungs']){
				const proposals=require('./'+name).candidates(input,im)
				for(const p of proposals){
					const target=name.startsWith('pen-flag')?'flag':'beam'
					assert.equal(kind,target==='beam'?'pair':'flag',name+' changed '+kind)
					const pts=(p.edges||[p.edge]).flatMap(i=>res.graph.edges[i].points)
					assert(pts.some(([x,y])=>layers[target].has(Math.round(y)*size+Math.round(x))))
				}
				assert.deepEqual(v,original)
			}
		}
		if(process.argv.includes('--competing')){
			const input={res,relations},im={width:size,height:size,v}
			assert.deepEqual(require('./pen-staff-opening').openings(input),[])
			for(const name of ['pen-common','pen-return-cell','pen-rest-ports','pen-rest-walk']){
				assert.deepEqual(require('./'+name).candidates(input,im),[],name+' changed '+kind)
				assert.deepEqual(v,original)
			}
		}
		const m=motifs(res,relations.staves,{width:size,height:size,v})
		function evaluate(m){
			const {notes,pairs,flags}=m
			assert.deepEqual(v,original)
			const edges=new Map(res.graph.edges.map(e=>[e.id,e]))
			const hit=(p,name)=>{
				const points=p.edges.flatMap(i=>edges.get(i).points)
				return points.filter(([x,y])=>layers[name].has(Math.round(y)*size+Math.round(x))).length*2>=points.length
			}
			const owners=notes.map(n=>scene.heads.findIndex(([x,y],j)=>n.type===(open?'loop':'mass')&&
				Math.hypot(n.x-x,n.y-y)<=13&&hit(n,'stem'+(j+1))))
			const valid=scene.heads.every((_,i)=>owners.includes(i))
			let ok=valid
			if(kind==='pair')ok=valid&&pairs.some(p=>new Set(p.notes.map(i=>owners[i])).size===2&&p.notes.every(i=>owners[i]>=0)&&hit(p,'beam'))
			else if(kind==='flag')ok=valid&&flags.some(p=>owners[p.note]===0&&hit(p,'flag'))
			else ok=valid&&!pairs.length&&!flags.length
			const exact=ok&&notes.length===scene.heads.length&&pairs.length===Number(kind==='pair')&&flags.length===Number(kind==='flag')
			return {exact,ok,owners}
		}
		const {exact,ok,owners}=evaluate(m)
		const {pairs,flags}=m
		if(continuity){
			const old=evaluate(require('./pen-ownership').detect(res,relations.staves,{width:size,height:size,v}))
			assert.ok(!old.exact||exact)
			assert.ok(!old.ok||ok)
		}
		if(exact)row.exact++
		row.tests++
		if(ok)row.hits++
		else console.log('miss',kind,open,slope,width,turn,shift,lean,owners)
		if(owners.includes(-1)||kind!=='pair'&&pairs.length||kind!=='flag'&&flags.length)row.extra++
		for(const p of readings(m)){
			assert.equal(p.duration,null)
			if(p.kind==='beam')assert.deepEqual(p.base,['1/2','1/2'])
			if(p.kind==='flag')assert.deepEqual(p.base,['1/2'])
		}
	}
	stats.push(row)
}
console.table(stats)
if((!wide||junction)&&(!stress||route))for(const row of stats){
	assert.equal(row.hits,row.tests)
	if(selection)assert.equal(row.exact,row.tests)
}
