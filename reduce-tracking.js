const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'src');

function processDir(directory) {
  const files = fs.readdirSync(directory);
  for (const file of files) {
    const fullPath = path.join(directory, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      processDir(fullPath);
    } else if (fullPath.endsWith('.jsx') || fullPath.endsWith('.js')) {
      let content = fs.readFileSync(fullPath, 'utf8');
      
      // Reduce custom large tracking
      content = content.replace(/tracking-\[0\.4em\]/g, 'tracking-[0.1em]');
      content = content.replace(/tracking-\[0\.3em\]/g, 'tracking-[0.05em]');
      content = content.replace(/tracking-\[0\.2em\]/g, 'tracking-wide');
      content = content.replace(/tracking-\[0\.15em\]/g, 'tracking-wide');
      
      // Reduce standard Tailwind tracking
      content = content.replace(/tracking-widest/g, 'tracking-wider');
      content = content.replace(/tracking-wider/g, 'tracking-wide');
      // maybe leave tracking-wide alone
      
      fs.writeFileSync(fullPath, content, 'utf8');
    }
  }
}

processDir(dir);
console.log('Tracking classes reduced globally.');
