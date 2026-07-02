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
    
    // Replace ../../ and ../ with @/ for known directories
    const dirsToReplace = ['components', 'store', 'api', 'utils', 'hooks', 'assets', 'admin', 'lib'];
    
    dirsToReplace.forEach(dir => {
      const regex1 = new RegExp(`['"]\\.\\./\\.\\./${dir}/(.*?)(?:\\.jsx?)?['"]`, 'g');
      content = content.replace(regex1, `'@/${dir}/$1'`);
      
      const regex2 = new RegExp(`['"]\\.\\./${dir}/(.*?)(?:\\.jsx?)?['"]`, 'g');
      content = content.replace(regex2, `'@/${dir}/$1'`);

      const regex3 = new RegExp(`['"]\\.\\./\\.\\./\\.\\./${dir}/(.*?)(?:\\.jsx?)?['"]`, 'g');
      content = content.replace(regex3, `'@/${dir}/$1'`);
    });

    // Replace constants imports
    content = content.replace(/['"]@\/utils\/constants(?:\\.js)?['"]/g, "'@/lib/constants'");

    // Specifically for pages that import from '.' or '..' components
    // If a page imports something like '../ProductCard'
    content = content.replace(/['"]\.\.\/([A-Z][a-zA-Z0-9]*)(?:\.jsx?)?['"]/g, "'@/components/$1'");
    content = content.replace(/['"]\.\/([A-Z][a-zA-Z0-9]*)(?:\.jsx?)?['"]/g, "'@/components/$1'");

    // Some specific cases like '../../components/layout/...' -> '@/components/layout/...'
    content = content.replace(/['"]\.\.\/\.\.\/components\/(.*?)['"]/g, "'@/components/$1'");

    // Remove .jsx from @ imports
    content = content.replace(/('@\/[A-Za-z0-9_/-]+)\.jsx?'/g, "$1'");
    content = content.replace(/("@\/[A-Za-z0-9_/-]+)\.jsx?"/g, '$1"');

    // Link from next/link doesn't take className well in older Next, but in 13+ it does.
    // Replace 'react-router-dom' in case any remained
    content = content.replace(/import {.*Link.*} from 'react-router-dom'/g, "import Link from 'next/link'");

    // Add 'use client' if missing and uses react hooks
    if ((content.includes('useState') || content.includes('useEffect') || content.includes('useRouter') || content.includes('framer-motion')) && !content.includes('use client')) {
       content = '"use client";\n' + content;
    }

    fs.writeFileSync(file, content, 'utf8');
  }
});

console.log('Imports fixed.');
