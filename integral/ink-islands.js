'use strict'
// Label original eight-connected ink once. A label indexes all primitives
// touching it, even when skeleton extraction split the pen trace.
function islands(g,im){
	const {width:w,height:h,v}=im,labels=new Int32Array(v.length)
	const queue=new Int32Array(v.length),groups=[]
	function label(k){
		if(!v[k]||labels[k])return labels[k]
		const id=groups.length+1
		let end=1,border=false
		queue[0]=k
		labels[k]=id
		for(let i=0;i<end;i++){
			const a=queue[i],x=a%w
			if(x===0||x===w-1||a<w||a>=w*(h-1))border=true
			for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
				const b=a+dx+w*dy
				if(x+dx<0||x+dx>=w||!v[b]||labels[b])continue
				labels[b]=id
				queue[end++]=b
			}
		}
		groups.push({seed:k,size:end,border,edges:[],masses:[],nodes:[],split:false})
		return id
	}
	function assign(field,id,points){
		const ids=new Set()
		for(const [x,y] of points){
			const i=Math.round(x),j=Math.round(y)
			if(i<0||i>=w||j<0||j>=h)continue
			const t=label(i+j*w)
			if(t)ids.add(t)
		}
		for(const t of ids){
			groups[t-1][field].push(id)
			if(ids.size>1)groups[t-1].split=true
		}
	}
	for(const n of g.nodes)assign('nodes',n.id,n.pixels)
	for(const e of g.edges)assign('edges',e.id,e.points)
	for(const m of g.masses)assign('masses',m.id,m.runs.map(([y,x])=>[x,y]))
	return {groups,labels}
}
// The complement of eight-connected ink uses four-connected paper.
// Report only regions fully enclosed by this component and containing
// no foreign ink.
function inspect(group,labels,im){
	const w=im.width,id=labels[group.seed],ink=new Set([group.seed])
	let left=w,right=0,top=im.height,bottom=0
	for(const k of ink){
		const x=k%w,y=Math.floor(k/w)
		left=Math.min(x,left)
		right=Math.max(x,right)
		top=Math.min(y,top)
		bottom=Math.max(y,bottom)
		for(const a of [-1,0,1])for(const b of [-1,0,1]){
			const j=k+a+b*w
			if(x+a>=0&&x+a<w&&labels[j]===id)ink.add(j)
		}
	}
	const seen=new Set(),holes=[]
	for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
		const start=x+y*w
		if(seen.has(start)||ink.has(start))continue
		const cells=new Set([start])
		let open=false,foreign=false
		for(const k of cells){
			seen.add(k)
			if(im.v[k])foreign=true
			const u=k%w,v=Math.floor(k/w)
			if(u===left||u===right||v===top||v===bottom)open=true
			if(u>left&&!ink.has(k-1))cells.add(k-1)
			if(u<right&&!ink.has(k+1))cells.add(k+1)
			if(v>top&&!ink.has(k-w))cells.add(k-w)
			if(v<bottom&&!ink.has(k+w))cells.add(k+w)
		}
		if(!open&&foreign)return
		if(!open)holes.push([...cells])
	}
	const points=keys=>[...keys].map(k=>({x:k%w,y:Math.floor(k/w)}))
	return {ink:points(ink),holes:holes.map(points)}
}
module.exports={islands,inspect}
