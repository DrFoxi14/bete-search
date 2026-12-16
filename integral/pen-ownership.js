'use strict'
const {motifs,primitives}=require('./pen-motifs')
const key=p=>p.map(Math.round).join()
// A primitive supported only by an end run is not an independent
// interior witness when a competing primitive has a disjoint inner run.
function contacts(res){
	const samples=new Map(res.lines.map(l=>[l.id,new Set(l.points.map(key))]))
	const proofs=new Map()
	for(const e of res.graph.edges){
		if(e.lineIds.length<2)continue
		const interior=[],terminal=[]
		for(const id of e.lineIds){
			const pixels=samples.get(id)
			let inner=false,end=false
			for(let i=0;i<e.points.length;){
				if(!pixels.has(key(e.points[i]))){i++;continue}
				const start=i++
				while(i<e.points.length&&pixels.has(key(e.points[i])))i++
				if(start===0||i===e.points.length)end=true
				else inner=true
			}
			if(inner)interior.push(id)
			else if(end)terminal.push(id)
		}
		if(interior.length&&terminal.length)proofs.set(e.id,{interior,terminal})
	}
	return proofs
}
function select(res,staff,raw){
	const {notes,pairs}=raw,proof=contacts(res)
	const {edges}=primitives(res)
	const rows=new Set(staff.flatMap(t=>t.rows.flatMap(row=>row.lineIds)))
	const deferred=new Map(),alternate=[]
	// Keep the raw candidate if a junction or staff crossing obscures
	// either independent stroke. Only promote fully witnessed branches.
	const flags=raw.flags.filter((f,i)=>{
		const n=notes[f.note]
		const shaft=n.edges.some(j=>edges.get(j).length===1&&edges.get(j)[0]===n.line)
		const free=f.edges.some(j=>{
			const owner=edges.get(j)
			return owner.length===1&&owner[0]!==n.line&&!rows.has(owner[0])
		})
		const row=f.edges.some(j=>edges.get(j).length&&edges.get(j).every(k=>rows.has(k)))
		if(shaft&&free&&!row)return true
		alternate.push({flag:i,reason:'shared-branch',shaft,free,row})
		return false
	})
	const claims=new Map()
	for(const [i,n] of notes.entries()){
		const k=n.type+':'+n.head
		if(!claims.has(k))claims.set(k,[])
		claims.get(k).push(i)
	}
	for(const [i,n] of notes.entries()){
		if(n.type!=='loop')continue
		const f=flags.find(t=>n.edges.every(e=>t.edges.includes(e))&&t.edges.some(e=>!n.edges.includes(e)))
		if(f){
			deferred.set(i,{reason:'inside-flag',anchor:f.note})
			continue
		}
		const terminal=edges.get(n.edges.at(-1))
		const row=terminal.find(j=>rows.has(j))
		if(row===undefined)continue
		const other=claims.get('loop:'+n.head).find(j=>j!==i&&!edges.get(notes[j].edges.at(-1)).some(k=>rows.has(k))&&!flags.some(t=>notes[j].edges.every(e=>t.edges.includes(e))))
		if(other!==undefined)deferred.set(i,{reason:'shared-row-end',row,other})
	}
	const groups=new Map()
	for(const [i,t] of pairs.entries()){
		const k=t.notes.map(j=>notes[j].head).sort((a,b)=>a-b).join()
		if(!groups.has(k))groups.set(k,[])
		groups.get(k).push(i)
	}
	const rejected=new Set()
	for(const ids of groups.values()){
		const conflicts=i=>pairs[i].notes.some(j=>notes[j].edges.some(e=>proof.get(e)?.terminal.includes(notes[j].line)))
		const intact=ids.filter(i=>!conflicts(i))
		if(!intact.length)continue
		for(const i of ids)if(conflicts(i)){
			rejected.add(i)
			alternate.push({pair:i,reason:'terminal-contact',intact})
		}
	}
	const active=pairs.filter((_,i)=>!rejected.has(i))
	const anchored=new Set([...active.flatMap(p=>p.notes),...flags.map(f=>f.note)])
	for(const [i,n] of notes.entries()){
		if(n.type!=='mass'||anchored.has(i))continue
		const other=claims.get('mass:'+n.head).find(j=>anchored.has(j)&&n.line===notes[j].line&&
			n.edges.slice(0,Math.min(n.edges.length,notes[j].edges.length)).every((e,k)=>e===notes[j].edges[k]))
		if(other!==undefined)deferred.set(i,{reason:'alternate-tip',other})
	}
	const index=new Map(),kept=[]
	for(const [i,n] of notes.entries()){
		if(deferred.has(i)){alternate.push({note:i,...deferred.get(i)});continue}
		index.set(i,kept.length)
		kept.push(n)
	}
	return {notes:kept,pairs:active.map(p=>({...p,notes:p.notes.map(i=>index.get(i))})),
		flags:flags.map(f=>({...f,note:index.get(f.note)})),alternate}
}
const detect=(res,staff,im)=>select(res,staff,motifs(res,staff,im))
module.exports={contacts,select,detect}
