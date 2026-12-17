'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {review}=require('./white-band')
const {cut}=require('./space-cut')
const root='data/int-results/',src=root+'integral-chord-contacts'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
const stats={pages:0,comparable:0,prior:0,verified:0,mass:0,linkOnly:0,crossings:0,neighbors:0,islands:0,terminal:0,anchorMass:0,tipCuts:0,anchorCuts:0,unresolved:0,unresolvedCorrect:0,
	unmatched:[],conflicts:0,opened:0,cuts:0,intervals:0,unique:0}
for(const page of pages){
	const input=read(src+'/'+page),prior=read(root+'score-pen-row-contact/'+page+'.review').contactPosition
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),ink=im.v.slice()
	const paper=require('./paper-row').review(input,im,prior)
	const core=require('./core-row').review(input,im,prior,paper)
	const space=require('./space-cut').review(input,im,prior,paper,core)
	const args=[prior,paper,core,space],saved=JSON.stringify([input,args])
	const result=review(input,im,...args)
	assert.equal(saved,JSON.stringify([input,args]))
	assert.deepEqual(ink,im.v)
	assert(result.conditional&&!result.reconstructed)
	stats.conflicts+=result.conflicts.length
	const trace={},ev=evalPage(page,src,trace),mapping=new Map(trace.heads)
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const positions=new Map()
	for(const h of input.relations.heads){
		const n=byId.get(mapping.get(h.id))
		const st=ev.clefTruth.find(s=>s.staff===h.staff&&s.strict&&n?.out.includes(s.gt))
		if(!st)continue
		const cells=byId.get(st.gt).out.map(i=>byId.get(i))
		const index=cls=>cells.filter(p=>p.cls===cls).sort((a,b)=>a.top-b.top).findIndex(p=>n.out.includes(p.id))
		const row=index('staffLine'),spaceIndex=index('staffSpace')
		if(row===-1&&spaceIndex===-1)continue
		const actual=row!==-1?2*row:2*spaceIndex-1
		positions.set(h.id,actual)
		stats.comparable++
		const old=prior.heads.find(p=>p.head===h.id&&p.indices.length===1)
		const q=[...paper.proposals,...core.proposals,...space.proposals].find(p=>p.head===h.id)
		if(old||q){
			assert.equal(q?.index??old.indices[0],actual)
			assert(!result.proposals.some(p=>p.head===h.id))
			stats.prior++
		}
	}
	for(const p of result.proposals){
		assert.equal(positions.get(p.head),p.index,page+'/'+p.head)
		stats.verified++
		// Open the component to the page edge, leaving both local rays
		// and any supporting mass unchanged. Verify the rays independently.
		const copy={...im,v:im.v.slice()}
		const guard=new Set()
		for(const path of p.cuts)for(const [x,y] of [...path.ink,...path.row])guard.add(x+y*im.width)
		if(p.mass!==undefined)for(const [y,x,z] of input.res.graph.masses[p.mass].runs){
			for(let j=x;j<=z;j++)guard.add(j+y*im.width)
		}
		const [sx,sy]=p.cuts[0].paper.at(-1)
		const route=[]
		for(const step of [1,-1]){
			route.length=0
			for(let x=sx;x>=0&&x<im.width;x+=step)route.push(x+sy*im.width)
			if(!route.some(k=>guard.has(k)))break
		}
		assert(!route.some(k=>guard.has(k)))
		for(const k of route)copy.v[k]=0
		const h=input.relations.heads.find(t=>t.id===p.head)
		for(const [i,path] of p.cuts.entries()){
			const [x,y]=path.row.at(-1)
			const target=new Map([[x+y*im.width,path.line]])
			assert.deepEqual(cut(h,input.relations.frame.n,i?1:-1,copy,target),path)
		}
		const opened=review(input,copy,...args)
		assert(!opened.proposals.some(t=>t.head===p.head))
		assert(!opened.unresolved.some(t=>t.head===p.head))
		stats.opened++
		if(p.mass!==undefined)stats.mass++
		else if(p.crossing){
			const {tip,route,contact,row,path}=p.crossing,g=input.res.graph
			assert(g.nodes[tip].degree===1&&route.length>=2&&path.length)
			assert(path.every(([x,y])=>im.v[y*im.width+x]))
			assert([g.edges[row].a,g.edges[row].b].includes(contact))
			let node=tip
			for(const id of route){
				const edge=g.edges[id]
				assert(edge.a===node||edge.b===node)
				if(id===route.at(-1))assert.equal(node,contact)
				node=edge.a===node?edge.b:edge.a
			}
			const remove={...im,v:im.v.slice()}
			for(const [x,y] of g.nodes[contact].pixels)remove.v[y*im.width+x]=0
			const other=require('./white-crossing').crossing(input,remove,h,p)
			assert(!other||other.contact!==contact)
			stats.crossings++
		}else if(p.island){
			const {isolatedSite}=require('./white-island')
			const atlas=require('./white-map').mapPaper(im)
			const r=input.relations
			assert.deepEqual(isolatedSite(input,im,atlas,h,p),p.island)
			const twin={...h,id:-1}
			assert(!isolatedSite({...input,relations:{...r,heads:[...r.heads,twin]}},im,atlas,h,p))
			assert(!isolatedSite(input,im,atlas,{...h,stems:[]},p))
			if(p.island.adjacent!==undefined){
				const {row,tip,adjacent}=p.island
				assert.notEqual(adjacent,p.region)
				assert.equal(input.res.graph.nodes[tip].degree,1)
				const altered={...im,v:im.v.slice()}
				for(const [x,y] of input.res.graph.nodes[tip].pixels)altered.v[y*im.width+x]=0
				assert(!isolatedSite(input,altered,atlas,h,p))
				assert(input.res.graph.edges[row].lineIds.some(id=>p.cuts.some(c=>c.line===id)))
				stats.neighbors++
			}else stats.islands++
		}else if(p.terminal){
			const {tip,route,contact,path}=p.terminal,g=input.res.graph
			assert(g.nodes[tip].degree===1&&route.length&&path.length)
			assert(path.every(([x,y])=>im.v[y*im.width+x]))
			let node=tip
			for(const id of route){
				const edge=g.edges[id]
				assert(edge.a===node||edge.b===node)
				node=edge.a===node?edge.b:edge.a
			}
			assert.equal(node,contact)
			const remove={...im,v:im.v.slice()}
			const [tx,ty]=path.at(-1)
			remove.v[ty*im.width+tx]=0
			const alternative=require('./white-terminal').terminal(input,remove,h,p)
			assert(!alternative||alternative.tip!==tip)
			stats.tipCuts++
			stats.terminal++
		}else{
			assert(p.links.length)
			if(p.links.every(t=>t.anchorMass!==undefined))stats.anchorMass++
			else stats.linkOnly++
		}
		for(const link of p.links){
			if(link.anchorMass===undefined)assert(!result.proposals.some(t=>t.head===link.anchor))
			else{
				const anchor=input.relations.heads.find(h=>h.id===link.anchor)
				assert.equal(require('./white-band').owner(input,im,anchor),link.anchorMass)
				const remove={...im,v:im.v.slice()}
				remove.v[Math.round(anchor.y)*im.width+Math.round(anchor.x)]=0
				const altered=require('./white-band').support(input,remove,h,new Set())
				assert(!altered.links.some(t=>t.anchor===link.anchor))
				stats.anchorCuts++
			}
		}
	}
	for(const p of result.unresolved){
		stats.unresolved++
		if(positions.has(p.head)){
			if(positions.get(p.head)===p.index)stats.unresolvedCorrect++
		}else{
			const h=input.relations.heads.find(t=>t.id===p.head)
			stats.unmatched.push({page,id:h.id,classes:nodes.filter(t=>maskAt(t,Math.round(h.x),Math.round(h.y))).map(t=>t.cls)})
		}
	}
	for(const group of result.chordOrder.groups){
		assert(!group.conflict)
		for(const {i,j,deltas} of group.pairs){
			const a=positions.get(group.heads[i]),b=positions.get(group.heads[j])
			if(a===undefined||b===undefined)continue
			assert(deltas.includes(b-a))
			stats.intervals++
			if(deltas.length===1)stats.unique++
		}
	}
	for(const dir of [0,1]){
		const copy={...im,v:im.v.slice()}
		for(const p of result.proposals)for(const [x,y] of p.cuts[dir].paper)copy.v[y*im.width+x]=255
		const changed=review(input,copy,...args)
		for(const p of result.proposals){
			assert(!changed.proposals.some(q=>q.head===p.head))
			stats.cuts++
		}
	}
	stats.pages++
	console.log(page,result.proposals.length,result.unresolved.length)
}
assert.equal(stats.pages,pages.length)
assert.equal(stats.cuts,2*stats.verified)
console.log(JSON.stringify(stats))
