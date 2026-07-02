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
const hooksDir = path.join(__dirname, 'src/hooks');

const files = [...walk(componentsDir), ...walk(hooksDir)];

files.forEach(file => {
  if (file.endsWith('.js') || file.endsWith('.jsx')) {
    let content = fs.readFileSync(file, 'utf8');
    
    // Check if "use client" is already there
    if (!content.includes('"use client"') && !content.includes("'use client'")) {
      content = '"use client";\n' + content;
    }

    // Replace react-router-dom
    content = content.replace(/import\s+{(.*?)}\s+from\s+['"]react-router-dom['"]/g, (match, p1) => {
      let imports = [];
      let navImports = [];
      
      const parts = p1.split(',').map(p => p.trim());
      parts.forEach(part => {
        if (part === 'Link') {
          imports.push("import Link from 'next/link';");
        } else if (part === 'useNavigate') {
          navImports.push('useRouter');
        } else if (part === 'useLocation') {
          navImports.push('usePathname');
          navImports.push('useSearchParams');
        } else if (part === 'useParams') {
          navImports.push('useParams');
        } else if (part === 'Outlet' || part === 'Routes' || part === 'Route' || part === 'Navigate') {
          // No direct equivalent, usually removed or handled differently
        }
      });
      
      let res = imports.join('\n');
      if (navImports.length > 0) {
        res += `\nimport { ${navImports.join(', ')} } from 'next/navigation';`;
      }
      return res;
    });

    // Replace useNavigate() with useRouter()
    content = content.replace(/useNavigate\(\)/g, 'useRouter()');
    content = content.replace(/useLocation\(\)/g, 'usePathname()'); // simplistic, but works for most basic cases
    content = content.replace(/const navigate = useRouter\(\)/g, 'const router = useRouter()');
    content = content.replace(/navigate\(/g, 'router.push(');

    fs.writeFileSync(file, content, 'utf8');
  }
});

console.log('Migration script completed.');
