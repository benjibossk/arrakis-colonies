// Spanish addresses the group as vosotros, everywhere: the seventh lot of missions had slipped into ustedes.
// node tools/test_es_address.js
const fs = require('fs'), path = require('path'), assert = require('assert')
const es = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'server', 'kubejs', 'assets', 'dune', 'lang', 'es_es.json'), 'utf8'))
const word = list => new RegExp('(?<!\\p{L})(' + list + ')(?!\\p{L})', 'iu')

const you = word('ustedes')
assert.deepStrictEqual(Object.keys(es).filter(k => you.test(es[k])), [], 'ustedes')

// the orders of the lot, in the form of ustedes: bare, or with a pronoun at their end
const lot = Object.keys(es).filter(k => /^dune\.(m10\.|op\.r[1-6]_|era\.line\.r[1-6]_)/.test(k))
assert.ok(lot.length > 200, 'the lot is not found: ' + lot.length)
const formal = word('lean|apaguen|rompan|tomen|entren|sigan|midan|salven|liberen|alumbren|' +
  '(desentiérren|hállen|quíten|sosténgan|despéjen|sáquen)(los|las|les|lo|la|le)')
assert.deepStrictEqual(lot.filter(k => formal.test(es[k])), [], 'an order given to ustedes')
// and every story tells the group what to do
const told = lot.filter(k => /^dune\.op\.r[1-6]_[a-z]+\.about$/.test(k))
assert.strictEqual(told.length, 12)
const familiar = word('\\p{L}+(ad|ed|id)(los|las|les|lo|la|le)?')
assert.deepStrictEqual(told.filter(k => !familiar.test(es[k])), [], 'no order to vosotros')
// the written missions had slipped the same way
const written = Object.keys(es).filter(k => /^dune\.(op\.)?wr[._]/.test(k))
assert.ok(written.length > 150, 'the written missions are not found: ' + written.length)
const polite = word('dejen|pongan|pesen|acusen|ganen|pregunten|sienten|hagan|retiren|pulsen|mantengan|vayan|resistan|tienen tres|les queda')
assert.deepStrictEqual(written.filter(k => polite.test(es[k])), [], 'a written mission speaks to ustedes')
console.log('es address: ok')
