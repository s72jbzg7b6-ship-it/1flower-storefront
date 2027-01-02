// Run with Node and sharp after updating the square catalog thumbnails.
// These are delivery sizes only. Gallery images and source thumbnails stay intact.
const fs = require('node:fs/promises')
const path = require('node:path')
const sharp = require('sharp')
const site = path.resolve(__dirname, '../..')

async function build() {
  for (const name of ['hero', 'hero-1220']) for (const width of [960, 1500]) {
    await sharp(path.join(site, 'assets/' + name + '-2050.webp')).resize(width)
      .webp({quality: 82, effort: 5}).toFile(path.join(site, 'assets/' + name + '-' + width + '.webp'))
  }
  const rows = JSON.parse(await fs.readFile(path.join(site, 'assets/catalog-core.json')))
  const dir = path.join(site, 'previews')
  await fs.mkdir(dir, {recursive: true})
  async function generate(row) {
    for (const photo of (row.photos || []).slice(1)) {
      if (!/^photos\/\d+-(side|top|detail)\.webp$/.test(photo)) continue
      await sharp(path.join(site, photo)).resize({width: 360, withoutEnlargement: true})
        .webp({quality: 75, effort: 5}).toFile(path.join(dir, path.basename(photo)))
    }
    const src = path.join(site, 'thumbs', row.id + '.webp')
    const {width, height} = await sharp(src).metadata()
    if (width !== height || width < 360) throw Error('Check thumbnail: ' + src)
    for (const size of [192, 360]) {
      await sharp(src).resize(size).webp({quality: 75, effort: 5})
        .toFile(path.join(dir, row.id + '-' + size + '.webp'))
    }
  }
  for (let i = 0; i < rows.length; i += 4) await Promise.all(rows.slice(i, i + 4).map(generate))
  console.log('Prepared two preview sizes for', rows.length, 'products')
}
build().catch(error => { console.error(error); process.exitCode = 1 })
