'use strict'
const {massForks}=require('./rest-mass-fork')
const ends=e=>[e.a,e.b]
const ids=a=>a.map(e=>e.id).sort((a,b)=>a-b)

// The short branch is either a leaf or a return to the same staff
// strand. The other branch continues through successive row contacts.
function trace({ctx,incident,ink,valid,U,V,s,m,inside,fork,tip,arms,near,tail,path,labels,owned}){
	const {g,free}=ctx
	if(arms.length!==1||path.vertices.length<3)return
	const [arm]=arms,leaf=ends(arm).find(i=>!inside(i)),root=ends(arm).find(inside)
	if(root===fork||g.nodes[leaf].masses.length||path.vertices.includes(leaf))return
	if(!(U(g.nodes[leaf])<U(g.nodes[root])&&U(g.nodes[root])<U(g.nodes[fork])&&V(g.nodes[root])<V(g.nodes[fork])))return
	if(!arm.lineIds.some(i=>free(i)&&ink(i).includes(arm)))return
	const support=[],levels=[]
	const row=(edges,core)=>{
		if(edges.length!==2)return false
		const lines=edges.map(labels)
		if(lines.some(a=>a.length!==1)||lines[0][0]!==lines[1][0])return false
		const [level]=lines[0]
		if(!level.startsWith(s.staff+'/'))return false
		if(edges.some(e=>ends(e).filter(core).length!==1))return false
		const reach=edges.map(e=>U(g.nodes[ends(e).find(i=>!core(i))])-U(g.nodes[ends(e).find(core)]))
		if(!reach.some(d=>d<0)||!reach.some(d=>d>0))return false
		if(levels.length&&Number(level.split('/')[1])!==Number(levels.at(-1).split('/')[1])+1)return false
		levels.push(level)
		support.push(...edges)
		return true
	}
	const external=near.filter(e=>e!==arm&&!ends(e).every(inside))
	if(!row(external,inside))return
	const shared=incident[leaf].length!==1
	if(shared){
		const back=incident[leaf].filter(e=>e!==arm)
		if(!external.some(e=>ends(e).includes(leaf))||back.length!==2||back.some(e=>labels(e).length!==1||labels(e)[0]!==levels[0]))return
		const onward=back.filter(e=>!external.includes(e))
		if(onward.length!==1||!ends(onward[0]).some(i=>U(g.nodes[i])<U(g.nodes[leaf])))return
		support.push(...onward)
	}
	for(const v of path.vertices.slice(1)){
		const sides=incident[v].filter(e=>!tail.includes(e))
		if(!sides.length&&v!==tip)continue
		if(!row(sides,i=>i===v))return
	}
	if(levels.length<3)return
	const internal=near.filter(e=>ends(e).every(inside))
	if(internal.some(e=>labels(e).length||!ends(e).includes(fork)||!ends(e).some(i=>incident[i].length===1)))return
	const body=[...tail,arm]
	const runs=m.runs.map(([y,x,z])=>({a:fork,b:fork,points:[[x,y],[z,y]]}))
	if([...body,...internal].some(e=>owned.has(e.id))||!valid([...body,...runs,...internal])||!valid([...body,...runs,...internal,...support]))return
	const contact=shared?{edge:arm.id,leaf,row:levels[0]}:null
	return {fork,tip,edges:ids(shared?tail:body),support:ids([...internal,...support,...(shared?[arm]:[])]),masses:[m.id],levels,contact}
}
function rowHooks(ctx,im){
	return massForks(ctx,im,trace)
}
module.exports={rowHooks}
