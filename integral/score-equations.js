'use strict'
// Finite exact linear equalities. A choice can contribute a different
// integer to each incident equation. All coefficients are BigInts.
function solve(sizes,rows){
	const incident=sizes.map(()=>[])
	for(const [i,row] of rows.entries()){
		const seen=new Set()
		for(const {id,values} of row.terms){
			if(!incident[id]||seen.has(id)||values.length!==sizes[id]||values.some(v=>typeof v!=='bigint'))throw Error('Invalid equation')
			incident[id].push(i)
			seen.add(id)
		}
		if(typeof row.target!=='bigint')throw Error('Invalid target')
	}
	const add=(a,b)=>new Set([...a].flatMap(x=>[...b].map(y=>x+y)))
	const unseen=new Set(sizes.keys()),components=[]
	for(const first of unseen){
		const vars=new Set([first]),eq=new Set()
		for(const id of vars){
			unseen.delete(id)
			for(const j of incident[id])if(!eq.has(j)){
				eq.add(j)
				for(const t of rows[j].terms)vars.add(t.id)
			}
		}
		const ids=[...vars].sort((a,b)=>a-b),dead=new Set()
		const initial=new Map(ids.map(i=>[i,Array.from({length:sizes[i]},(_,j)=>j)]))
		function propagate(domains){
			const todo=new Set(eq)
			for(const j of todo){
				todo.delete(j)
				const {terms,target}=rows[j]
				const ds=terms.map(t=>new Set(domains.get(t.id).map(a=>t.values[a])))
				const prefix=[new Set([0n])]
				for(const d of ds)prefix.push(add(prefix.at(-1),d))
				if(!prefix.at(-1).has(target))return false
				let right=new Set([0n])
				for(let k=terms.length-1;k>=0;k--){
					const {id,values}=terms[k],old=domains.get(id)
					const next=old.filter(a=>{
						for(const v of prefix[k])if(right.has(target-v-values[a]))return true
						return false
					})
					if(next.length!==old.length){
						domains.set(id,next)
						for(const other of incident[id])if(other!==j)todo.add(other)
					}
					right=add(right,ds[k])
				}
			}
			return true
		}
		function search(domains){
			if(!propagate(domains))return null
			const key=ids.map(i=>domains.get(i).join(',')).join('|')
			if(dead.has(key))return null
			// A choice whose contributions are identical in all rows needs
			// no branching. Pick an unresolved separator first.
			let pick
			for(const i of ids){
				const ds=domains.get(i)
				if(ds.length<2||pick!==undefined&&incident[i].length<=incident[pick].length)continue
				if(incident[i].some(j=>{
					const t=rows[j].terms.find(t=>t.id===i)
					return ds.some(a=>t.values[a]!==t.values[ds[0]])
				}))pick=i
			}
			if(pick===undefined)return ids.map(i=>domains.get(i)[0])
			for(const a of domains.get(pick)){
				const solution=search(new Map(domains).set(pick,[a]))
				if(solution)return solution
			}
			dead.add(key)
			return null
		}
		const witnesses=[],support=ids.map(()=>new Set())
		if(ids.every(i=>sizes[i]>0)&&propagate(initial)){
			for(const [j,id] of ids.entries())for(const a of initial.get(id)){
				if(support[j].has(a))continue
				const w=search(new Map(initial).set(id,[a]))
				if(!w)continue
				witnesses.push(w)
				w.forEach((v,k)=>support[k].add(v))
			}
		}
		components.push({ids,rows:[...eq],witnesses,support:support.map(d=>[...d].sort((a,b)=>a-b))})
	}
	for(const [j,row] of rows.entries())if(!row.terms.length&&row.target!==0n)components.push({ids:[],rows:[j],witnesses:[],support:[]})
	return components
}

// Restrict the variables as well as the equations. An unrelated empty
// domain must not invalidate a witness for an independent subsystem.
function subsystem(sizes,rows,selected){
	const ids=[...new Set(selected.flatMap(j=>rows[j].terms.map(t=>t.id)))].sort((a,b)=>a-b)
	const local=new Map(ids.map((id,i)=>[id,i]))
	const eq=selected.map(j=>({...rows[j],terms:rows[j].terms.map(t=>({...t,id:local.get(t.id)}))}))
	return solve(ids.map(i=>sizes[i]),eq).every(c=>c.witnesses.length)
}
function conflict(sizes,rows,c){
	if(c.witnesses.length)return null
	const empty=c.ids.filter(i=>!sizes[i])
	if(empty.length)return {empty,rows:[]}
	let core=c.rows.slice()
	for(const i of c.rows){
		const trial=core.filter(j=>j!==i)
		if(!subsystem(sizes,rows,trial))core=trial
	}
	return {empty:[],rows:core}
}
module.exports={solve,subsystem,conflict}
