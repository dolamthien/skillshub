const fs = require('fs');
const path = require('path');

function replaceInFolder(dir, ext) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      // replaceInFolder(fullPath, ext);
    } else if (fullPath.endsWith(ext)) {
      let content = fs.readFileSync(fullPath, 'utf8');
      
      let newContent = content
        .replace(/from '\.\/shared\/(Standard[a-zA-Z0-9_]+)'/g, "from '../ui/$1'");
        
      if (content !== newContent) {
        fs.writeFileSync(fullPath, newContent);
        console.log(`Updated ${fullPath}`);
      }
    }
  }
}

replaceInFolder(path.join(__dirname, 'src/components/admin'), '.tsx');
