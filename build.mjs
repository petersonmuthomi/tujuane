const assets = /\.(ico|png|jpe?g|webp|svg|gif|woff2?|webmanifest)$|^(robots\.txt|sitemap\.xml)$/i;

for (const file of await readdir('.')) {
  const type = file.split('.').pop();

  if (assets.test(file)) {
    await cp(file, `dist/${file}`);
    continue;
  }
  if (!['html', 'css', 'js'].includes(type)) continue;

  const code = await readFile(file, 'utf8');
  const out = type === 'html'
    ? await minify(code, {
        collapseWhitespace: true, conservativeCollapse: true,
        removeComments: true, minifyCSS: true, minifyJS: true
      })
    : (await transform(code, { loader: type, minify: true })).code;

  await writeFile(`dist/${file}`, out);
}