'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const pagePath = path.join(root, 'index.html');
const baseline = '9e47d396bdf45557ec5d005473236b8696b3cb38';
const sections = ['overall', 'interfaces', 'modules', 'components', 'views'];
const mermaidExtensions = new Set(['.mmd', '.mermaid']);
const imageTypes = new Map([
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
]);
const dataPattern = /(<script id="chart-data" type="application\/json">)[\s\S]*?(<\/script>)/;

function metadata(data, key) {
  return data.match(new RegExp('^%%[ \\t]*' + key + '[ \\t]*:[ \\t]*(.+)$', 'm'))?.[1].trim();
}

function readChart(section, filename) {
  const { name, ext } = path.parse(filename);
  const file = 'sources/' + section + '/' + filename;
  const content = fs.readFileSync(path.join(root, file));
  const id = section + '-' + name;
  const fallbackTitle = name.replace(/^\d+[_. -]+/, '').replace(/[-_]+/g, ' ');
  const imageType = imageTypes.get(ext.toLowerCase());
  if (imageType) {
    return { id, section, file, title: fallbackTitle, kind: 'image', data: 'data:' + imageType + ';base64,' + content.toString('base64') };
  }

  const data = content.toString('utf8').replace(/\r\n/g, '\n').trim();
  const title = metadata(data, 'title') || fallbackTitle;
  const revision = metadata(data, 'revision') || baseline;
  const evidence = (metadata(data, 'source') || '').split(',').map(value => value.trim()).filter(Boolean);
  if (!/^[0-9a-f]{40}$/.test(revision)) throw new Error('Invalid InferRSI revision in ' + file);
  for (const source of evidence) {
    if (!/^(docs|src|tests)\/[A-Za-z0-9_./-]+(?:#L\d+(?:-L\d+)?)?$/.test(source) || source.includes('..')) {
      throw new Error('Invalid evidence path in ' + file + ' · ' + source);
    }
  }
  const links = [...data.matchAll(/^%%[ \t]*link:[ \t]*(node|edge)[ \t]+([^\r\n]+?)[ \t]+->[ \t]+(\S+)[ \t]*$/gm)]
    .flatMap(([, kind, names, target]) => names.trim().split(/[ \t]+/).map(name => ({ kind, name, target })));
  return { id, section, file, title, revision, evidence, kind: 'mermaid', data, links };
}

function readSection(section) {
  const folder = path.join(root, 'sources', section);
  return fs.readdirSync(folder, { withFileTypes: true })
    .filter(file => {
      const extension = path.extname(file.name).toLowerCase();
      return file.isFile() && !file.name.startsWith('.') && (mermaidExtensions.has(extension) || imageTypes.has(extension));
    })
    .map(file => file.name)
    .sort()
    .map(filename => readChart(section, filename));
}

const charts = sections.flatMap(readSection);
const ids = new Set(charts.map(chart => chart.id));
if (ids.size !== charts.length) throw new Error('Use one source file per diagram ID.');
for (const chart of charts) {
  for (const link of chart.links || []) {
    if (!ids.has(link.target)) throw new Error('Unknown diagram target in ' + chart.file + ' · ' + link.target);
  }
}

const page = fs.readFileSync(pagePath, 'utf8');
if (!dataPattern.test(page)) throw new Error('Missing diagram data block in index.html.');
const data = JSON.stringify(charts).replace(/</g, '\\u003c');
const nextPage = page.replace(dataPattern, (_, open, close) => open + data + close);

if (process.argv.includes('--check')) {
  // The standalone SVG uses absolute line positions, including in the downloaded file.
  const system = fs.readFileSync(path.join(root, 'system.html'), 'utf8');
  const nodes = system.match(/<a\b[^>]*data-area="node"[^>]*>[\s\S]*?<\/a>/g) || [];
  if (!nodes.length) throw new Error('Missing system.html nodes.');
  const minPitch = 20; // 15px text occupies about 19 SVG units in Chrome and Edge.
  for (const node of nodes) {
    const lines = node.match(/<tspan\b[^>]*>[^<]*<\/tspan>/g) || [];
    const y = lines.map(line => Number(line.match(/\sy="([^"]+)"/)?.[1]));
    if (!y.length || y.some((v, i) => !Number.isFinite(v) || (i > 0 && v - y[i - 1] < minPitch))) {
      throw new Error('Check line spacing in system.html: ' + node.match(/data-key="([^"]+)"/)?.[1]);
    }
  }

  if (nextPage !== page) throw new Error('Run node scripts/refresh-design-atlas.cjs and commit index.html.');
  console.log('Verified ' + charts.length + ' diagram sources.');
} else {
  if (nextPage !== page) {
    const temporary = pagePath + '.' + process.pid + '.tmp';
    try {
      fs.writeFileSync(temporary, nextPage, { flag: 'wx' });
      fs.renameSync(temporary, pagePath);
    } finally {
      fs.rmSync(temporary, { force: true });
    }
  }
  console.log('Refreshed ' + charts.length + ' diagrams.');
}
