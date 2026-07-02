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

const componentsDir = path.join(__dirname, 'src/components');
const files = walk(componentsDir);

files.forEach(file => {
  if (file.endsWith('.js') || file.endsWith('.jsx')) {
    let content = fs.readFileSync(file, 'utf8');
    let changed = false;

    const newContent = content.replace(/(<Link\s+[^>]*?)to=(['"{])/gs, '$1href=$2');

    if (newContent !== content) {
      fs.writeFileSync(file, newContent, 'utf8');
      console.log('Fixed links in:', file);
    }
  }
});

console.log('Link fix completed.');
