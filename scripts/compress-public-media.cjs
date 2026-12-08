const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const publicDir = path.resolve(__dirname, '..', 'public');
const maxBytes = 300 * 1024;
const rasterExtensions = /\.(png|jpe?g|webp|avif)$/i;

async function compress(filePath) {
  const sourceBytes = fs.statSync(filePath).size;
  if (sourceBytes <= maxBytes || !rasterExtensions.test(filePath)) return null;

  const source = sharp(filePath, { animated: false });
  const metadata = await source.metadata();
  const originalWidth = metadata.width;
  if (!originalWidth) return null;

  let width = originalWidth;
  let quality = 80;
  let output;
  let outputBytes = Infinity;

  // Keep the original dimensions where possible. If a photographic asset is
  // still over the budget at a readable quality, reduce its display width.
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const pipeline = sharp(filePath).resize({ width, withoutEnlargement: true }).webp({ quality, effort: 6 });
    output = await pipeline.toBuffer();
    outputBytes = output.length;
    if (outputBytes <= maxBytes) break;
    if (quality > 52) quality -= 7;
    else width = Math.max(480, Math.floor(width * 0.86));
  }

  if (outputBytes > maxBytes) {
    throw new Error(`Could not compress ${path.basename(filePath)} below 300 KB (got ${outputBytes} bytes)`);
  }

  const outputPath = filePath.replace(/\.[^.]+$/i, '.webp');
  fs.writeFileSync(outputPath, output);
  fs.unlinkSync(filePath);
  return { source: path.basename(filePath), output: path.basename(outputPath), bytes: outputBytes, width, quality };
}

async function main() {
  const files = fs.readdirSync(publicDir)
    .map((name) => path.join(publicDir, name))
    .filter((filePath) => fs.statSync(filePath).isFile());
  const results = [];
  for (const filePath of files) {
    const result = await compress(filePath);
    if (result) results.push(result);
  }
  for (const result of results) console.log(`${result.source} -> ${result.output} (${result.bytes} bytes, ${result.width}px, q${result.quality})`);
  console.log(`Compressed ${results.length} assets. Maximum output is ${maxBytes} bytes.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
