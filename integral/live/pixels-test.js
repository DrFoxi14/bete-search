'use strict'
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {decodeGray}=require('../../tools/muscima/png')
const pages=require('../../data/muscima-pp/splits.json').waves.v1.pages
async function test(){
	const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true})
	try{
		const page=await browser.newPage()
		await page.route('**/analyze?*',route=>route.fulfill({status:409,body:'Test de transport'}))
		const first=pages.findIndex(p=>p.includes('W-40'))
		for(const i of [first,...pages.keys()]){
			const request=page.waitForRequest(r=>r.url().includes('/analyze?'))
			if(!page.url().startsWith('http'))await page.goto('http://127.0.0.1:4317/')
			else await page.locator('#sample').selectOption(String(i))
			const bytes=(await request).postDataBuffer()
			const raw=decodeGray('data/muscima-pp/images/'+pages[i]+'.png')
			assert(bytes.equals(Buffer.from(raw.v)),pages[i])
			console.log(pages[i],bytes.length)
		}
	}finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
