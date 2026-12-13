// Build the offline image recognizer from the locked MIT-licensed millirec package.
// Only keep the pure JS inference functions. No CDN loader, Wasm, fetch or tracking.
import { readFileSync, writeFileSync } from 'node:fs'
const base = 'node_modules/millirec/dist/char-cnn/'
const read = (p) => readFileSync(base + p, 'utf8')
const lib = read('core.js')
function chunk(start, end) {
  const a = lib.indexOf(start),
    b = lib.indexOf(end, a)
  if (a === -1 || b < a) throw Error('Review the millirec runtime before updating')
  return lib.slice(a, b)
}
const fields = ['all', 'accurate', 'digits', 'lowercase'].map((k) => {
  const cfg = JSON.parse(read('options/' + k + '.json'))
  const stage = cfg.stages.at(-1)
  return [
    cfg.classes,
    ...[stage.model, stage.head].map((n) => readFileSync(base + n).toString('base64')),
  ]
})
const words = JSON.parse(read('../overlap/words.json')).filter((w) => /^[a-z]+$/.test(w))
const license = read('../../LICENSE')
const source =
  '/* ' +
  license +
  ' */\n' +
  chunk('var BITS_OF', 'function expandToInt8') +
  chunk('function parseHead', 'var _planeBuf') +
  chunk('function normalizePlane', '// ../../library') +
  '\nconst fields=' +
  JSON.stringify(fields) +
  '\nexport const words=' +
  JSON.stringify(words) +
  '\n' +
  `const unpack=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const loaded=[]
export function predict(index,plane){
 if(!loaded[index]){
    const [alphabet,model,head]=fields[index]
    loaded[index]={alphabet,model:parseModel(unpack(model)),head:parseHead(unpack(head))}
 }
 const {alphabet,model,head}=loaded[index]
 const x=normalizePlane(plane,model.size)
 // EMNIST letters fill most of the crop. Also try a heavier stroke for thin pen.
 const v=unit(embed(model,x))
 const z=logits(head,v)
 return {alphabet,scores:softmax(z)}
}
`
writeFileSync('src/ink/net.js', source)
