'use strict'
const fs=require('node:fs')
const {decodeGray}=require('../tools/muscima/png')
const {processPage}=require('./page-engine')
const [png,graph,dest]=process.argv.slice(2)
if(!png||!graph||!dest)throw Error('node integral/page-cli.js page.png ledger-fragments.json output.json')
const result=processPage(JSON.parse(fs.readFileSync(graph)),decodeGray(png))
fs.writeFileSync(dest,JSON.stringify(result),{flag:'wx'})
