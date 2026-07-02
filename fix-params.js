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

const files = walk(path.join(__dirname, 'src/app/api'));

files.forEach(file => {
  if (file.endsWith('route.js')) {
    let content = fs.readFileSync(file, 'utf8');
    
    // Check if it has { params } in function signature
    if (content.includes('{ params }')) {
      // Find all instances of "params.id" or "params.productId" etc
      const hasParamsUsage = content.includes('params.');
      if (hasParamsUsage) {
        // Inject await
        content = content.replace(/(export async function \w+\([^,]+,\s*\{\s*params\s*\}\)\s*\{[\s\S]*?try\s*\{)/g, `$1\n    const resolvedParams = await params;`);
        
        // Replace all params.XYZ with resolvedParams.XYZ
        content = content.replace(/params\.([a-zA-Z0-9_]+)/g, 'resolvedParams.$1');
        
        fs.writeFileSync(file, content, 'utf8');
        console.log("Fixed:", file);
      }
    }
  }
});
console.log("Done");
