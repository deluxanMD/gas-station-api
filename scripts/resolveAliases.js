// `tsc` copies the `@/*` path alias into its output as written, and Node cannot resolve it.
// This rewrites each one in dist/ to a relative path, so the build runs with plain `node`.
const fs = require('fs');
const path = require('path');

const distDir = path.resolve(__dirname, '..', 'dist');
const aliasRequire = /require\((["'])@\/([^"']+)\1\)/g;

const rewriteFile = (file) => {
  const source = fs.readFileSync(file, 'utf8');
  const output = source.replace(aliasRequire, (_match, quote, modulePath) => {
    const target = path.join(distDir, modulePath);
    // Fail the build rather than ship an import that only breaks at startup.
    require.resolve(target);
    let relative = path.relative(path.dirname(file), target).split(path.sep).join('/');
    if (!relative.startsWith('.')) relative = `./${relative}`;
    return `require(${quote}${relative}${quote})`;
  });
  if (output !== source) fs.writeFileSync(file, output);
};

const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const entryPath = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(entryPath);
    else if (entry.name.endsWith('.js')) rewriteFile(entryPath);
  }
};

walk(distDir);
