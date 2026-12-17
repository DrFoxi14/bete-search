'use strict'
importScripts('/white-map.js')
self.onmessage=({data})=>{
	const {labels,regions}=self.mapPaper(data)
	const area=Uint32Array.from(regions,r=>r.area)
	const border=Uint8Array.from(regions,r=>Number(r.border))
	self.postMessage({labels,area,border},[labels.buffer,area.buffer,border.buffer])
}
