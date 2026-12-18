import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
const assets = readdirSync('site/assets')
  .sort()
  .map((n) => 'assets/' + n)
const files = ['index.html', ...assets]
const read = (path) => readFileSync('site/' + path, 'utf8')
const notice =
  readFileSync('src/assets/OFL.txt', 'utf8') +
  '\n' +
  [
    'react',
    'react-dom',
    'scheduler',
    'three',
    'millirec',
    'lucide-react',
    '@fontsource/nunito',
    '@fontsource/fredoka',
  ]
    .map((dep) => dep + '\n' + readFileSync('node_modules/' + dep + '/LICENSE', 'utf8'))
    .join('\n')
writeFileSync(
  'site/index.html',
  read('index.html').replace('</html>', '<!--\n' + notice.replaceAll('--', '- -') + '-->\n</html>'),
)
const hash = createHash('sha256')
for (const file of files) hash.update(file).update(read(file))
const id = hash.digest('hex').slice(0, 20)
const source = readFileSync('scripts/worker.js', 'utf8')
writeFileSync(
  'site/sw.js',
  source.replace('__VERSION__', id).replace('__FILES__', JSON.stringify(files)),
)
// A self-contained application for local file:// use. The hosted build has separate assets.
const js = assets.filter((x) => x.endsWith('.js'))
const css = assets.filter((x) => x.endsWith('.css'))
if (js.length !== 1 || css.length !== 1)
  throw Error('Recheck portable packaging after code splitting')
const portable = read('index.html')
  .replace(
    /<script [^>]*src="[^"]+"[^>]*><\/script>/,
    () =>
      '<script type="module">' + read(js[0]).replaceAll(/<\/script/gi, '<\\/script') + '</script>',
  )
  .replace(/<link [^>]*href="[^"]+\.css"[^>]*>/, () => '<style>' + read(css[0]) + '</style>')
if (portable.includes('src="/assets/') || portable.includes('href="/assets/'))
  throw Error('External file in portable build')
writeFileSync('Unmask.html', portable)
const investigation = portable.replace('<html lang="en">', '<html lang="en" data-investigation>')
if (investigation === portable) throw Error('Missing investigation entry')
writeFileSync('Unmask-Investigation.html', investigation)
