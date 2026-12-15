'use strict'
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const sites=es=>[...new Set(es.flatMap(ends))].sort((a,b)=>a-b)
function component(es,start){
	const nodes=new Set([start])
	for(const v of nodes)for(const e of es)if(ends(e).includes(v)){
		nodes.add(e.a)
		nodes.add(e.b)
	}
	return es.filter(e=>nodes.has(e.a))
}
function forks({g,r,edges,isolated,rows},im){
	const changes=[]
	for(const h of r.heads){
		if(h.stems.length!==2)continue
		const ss=isolated.filter(s=>h.stems.includes(s.id))
		if(ss.length!==2||!ss.every(s=>s.heads.length===1&&s.heads[0]===h.id))continue
		const lines=ss[0].lineIds.filter(i=>ss[1].lineIds.includes(i)&&!rows.has(i))
		if(lines.length!==1)continue
		const [line]=lines
		if([...r.beams,...r.barlines,...r.stems.filter(s=>!ss.includes(s))].some(t=>t.lineIds.includes(line)))continue
		const es=edges.get(line)
		const find=p=>sites(es).filter(v=>p&&g.nodes[v].x===p[0]&&g.nodes[v].y===p[1])
		const parts=[]
		for(const s of ss){
			const roots=find(s.headPoint),tips=find(s.freePoint)
			if(roots.length!==1||tips.length!==1||roots[0]===tips[0])break
			const [root]=roots,[tip]=tips
			const path=component(es,root)
			if(!sites(path).includes(tip)||!supported(path,g.nodes,im))break
			parts.push({root,tip,path})
		}
		if(parts.length!==2||parts[0].path.some(e=>parts[1].path.includes(e)))continue
		const proofs=[]
		for(const {root,path,tip} of parts){
			const other=parts.find(t=>t.root!==root)
			const arms=path.filter(e=>e.a!==e.b&&ends(e).includes(root))
			if(arms.length<2||g.nodes[root].degree<3)continue
			for(const m of g.nodes[root].masses){
				const mass=g.masses[m]
				const branch=arms.find(e=>ends(e).some(v=>v!==root&&v!==tip&&mass.nodes.includes(v)&&g.nodes[v].degree===1))
				if(!branch||!sites(other.path).some(v=>mass.nodes.includes(v)))continue
				const runs=mass.runs.map(([y,x,z])=>({a:root,b:root,points:[[x,y],[z,y]]}))
				if(!supported([...path,...other.path,...runs],g.nodes,im))continue
				proofs.push({kind:'interrupted-fork',mass:m,line,root,branch:branch.id,
					paths:parts.map(t=>t.path.map(e=>e.id).sort((a,b)=>a-b))})
			}
		}
		if(proofs.length===1)changes.push({head:h.id,stems:ss.map(s=>s.id),retained:[],proof:proofs[0]})
	}
	return changes
}
module.exports={forks}
