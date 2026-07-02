const fs = require('fs');
const path = require('path');

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(function (file) {
    file = path.join(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) {
      results = results.concat(walk(file));
    } else {
      results.push(file);
    }
  });
  return results;
}

const srcDir = path.join(__dirname, 'src');
const allFiles = walk(srcDir);

// Build map of filename (without extension) to its exact @/ alias path
const fileMap = {};
allFiles.forEach(file => {
  const ext = path.extname(file);
  if (ext === '.js' || ext === '.jsx') {
    const baseName = path.basename(file, ext);
    // Path relative to src
    let relPath = path.relative(srcDir, file).replace(/\\/g, '/');
    relPath = relPath.replace(/\.jsx?$/, '');
    
    // We only care about components, hooks, api, utils mapping
    // But mostly components are problematic
    fileMap[baseName] = `@/${relPath}`;
  }
});

// Now iterate over all files and fix broken imports
allFiles.forEach(file => {
  if (file.endsWith('.js') || file.endsWith('.jsx')) {
    let content = fs.readFileSync(file, 'utf8');
    let changed = false;

    // We will look for imports like `import X from 'Y';`
    const importRegex = /import\s+.*?\s+from\s+['"](.*?)['"]/g;
    let match;
    const newContent = content.replace(importRegex, (matchStr, importPath) => {
      // If it's a relative path or an incorrect @/ path
      if (importPath.startsWith('.') || importPath.startsWith('@/')) {
        const parts = importPath.split('/');
        const targetFile = parts[parts.length - 1]; // e.g. UserMenu
        
        // If we have a mapping for it, use it
        if (fileMap[targetFile]) {
          return matchStr.replace(importPath, fileMap[targetFile]);
        }
      }
      return matchStr;
    });

    if (newContent !== content) {
      fs.writeFileSync(file, newContent, 'utf8');
    }
  }
});

console.log('Intelligent import fix completed.');
