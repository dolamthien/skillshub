import fs from 'fs';
import path from 'path';

function processDir(dir: string) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      processDir(fullPath);
    } else if (fullPath.endsWith('.tsx') || fullPath.endsWith('.ts')) {
      let content = fs.readFileSync(fullPath, 'utf8');
      if (content.includes('alert(')) {
        console.log(`Processing ${fullPath}`);
        
        let needsImport = !content.includes("import toast");
        if (needsImport && !content.includes("import { toast } from 'react-hot-toast'")) {
            content = "import toast from 'react-hot-toast';\n" + content;
        }

        content = content.replace(/alert\(([^)]+)\)/g, (match, p1) => {
            if (p1.includes('toast')) return match;
            if (match.toLowerCase().includes('success') || match.toLowerCase().includes('copied')) {
                return `toast.success(${p1})`;
            }
            return `toast.error(${p1})`;
        });

        fs.writeFileSync(fullPath, content, 'utf8');
      }
    }
  }
}

processDir(path.join(process.cwd(), 'src'));
console.log('Done replacing alerts!');
