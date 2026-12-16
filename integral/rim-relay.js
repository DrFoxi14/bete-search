'use strict'
const {carriers}=require('./rim-carrier')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a

// A pen excursion can leave the rim, but cannot rejoin another object.
// Follow every branch, including leaf forks, with the same sampled line.
function excursion({g,free},incident,ink,rim,vertices,edge){
	const v=ends(edge).find(i=>vertices.has(i))
	const lines=edge.lineIds.filter(i=>free(i)&&ink(i).includes(edge)&&rim.some(e=>ends(e).includes(v)&&ink(i).includes(e)))
	if(lines.length!==1)return
	const seen=new Set(vertices),branch=[],pending=[[v,edge]]
	while(pending.length){
		const [from,e]=pending.pop(),to=other(e,from)
		if(seen.has(to)||g.nodes[to].masses.length||!ink(lines[0]).includes(e))return
		seen.add(to)
		branch.push(e)
		for(const t of incident[to])if(t!==e)pending.push([to,t])
	}
	return branch
}

// A change of line requires a whole shared edge with samples from both
// primitives. Mere incidence at a junction is insufficient.
function bridge({g,rows,free},incident,ink,U,v,sides,target){
	const shared=sides[0].lineIds.filter(i=>free(i)&&sides.every(e=>ink(i).includes(e)))
	if(shared.length!==1)return
	const candidates=[]
	for(const first of sides){
		const sign=Math.sign(U(g.nodes[other(first,v)])-U(g.nodes[v]))
		if(!sign||!sides.some(e=>sign*(U(g.nodes[other(e,v)])-U(g.nodes[v]))<0))return
		const pending=[{current:first,from:v,path:[]}]
		while(pending.length){
			const {current,from,path}=pending.pop()
			const to=other(current,from)
			if(g.nodes[to].masses.length)continue
			const labels=current.lineIds.filter(i=>ink(i).includes(current))
			const assigned=labels.filter(i=>rows.has(i))
			if(assigned.length){
				if(!assigned.every(i=>rows.get(i)===target)||candidates.length)return
				candidates.push(path)
				continue
			}
			const next=incident[to].filter(e=>sign*(U(g.nodes[other(e,to)])-U(g.nodes[to]))>0&&
				labels.some(i=>free(i)&&ink(i).includes(e)))
			for(const e of next)pending.push({current:e,from:to,path:[...path,e]})
		}
	}
	if(candidates.length===1)return candidates[0]
}

function relay(ctx,incident,ink,U,c,vertices,extra,b,root,shaft,levels,staff){
	if(levels.length!==1||extra.length!==1)return
	const branch=excursion(ctx,incident,ink,c.rim,vertices,extra[0])
	if(!branch)return
	const path=b[0]===root?b:[...b].reverse()
	let row=Number(levels[0].split('/')[1]),step
	const support=branch.slice(1)
	for(const v of path.slice(1,-1)){
		const sides=incident[v].filter(e=>!shaft.includes(e))
		if(!sides.length)continue
		if(sides.length!==2)return
		const labels=sides.map(e=>new Set(e.lineIds.filter(i=>ink(i).includes(e)).map(i=>ctx.rows.get(i)).filter(Boolean)))
		if(labels.every(s=>s.size===1)){
			const [label]=labels[0]
			if(!label.startsWith(staff+'/')||!labels[1].has(label))return
			const next=Number(label.split('/')[1])
			step??=next-row
			if(Math.abs(step)!==1||next!==row+step)return
			row=next
		}else{
			if(!step||labels.some(s=>s.size))return
			row+=step
			const link=bridge(ctx,incident,ink,U,v,sides,staff+'/'+row)
			if(!link)return
			support.push(...link)
		}
		support.push(...sides)
	}
	if(!step||incident[path.at(-1)].length!==1)return
	return support
}
function relays(ctx,im){
	return carriers(ctx,im,false,null,relay)
}
module.exports={relays}
