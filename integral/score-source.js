'use strict'
const bridge=process.argv.includes('--pen-bridge')
const incidence=process.argv.includes('--pen-incidence')
const root='data/int-results/'
const source=root+'integral-'+(bridge?'pen-bridge':incidence?'pen-incidence':'ledger-fragments')
const dir=root+(bridge?'score-pen-bridge/':incidence?'score-pen-incidence/':'score-system/')
module.exports={source,dir}
