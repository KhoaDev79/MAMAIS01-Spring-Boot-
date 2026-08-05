const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'src');
const regex = /tracking-(widest|wider|wide|\[[^\]]+\])/g;

function walkDir(currentPath) {
  const files = fs.readdirSync(currentPath);
  for (const file of files) {
    const fullPath = path.join(currentPath, file);
    if (fs.statSync(fullPath).isDirectory()) {
      walkDir(fullPath);
    } else if (fullPath.endsWith('.jsx') || fullPath.endsWith('.js')) {
      let content = fs.readFileSync(fullPath, 'utf8');
      if (regex.test(content)) {
        content = content.replace(regex, 'tracking-normal');
        fs.writeFileSync(fullPath, content, 'utf8');
        console.log(`Updated ${fullPath}`);
      }
    }
  }
}

walkDir(dir);
console.log("Finished replacing tracking classes.");
