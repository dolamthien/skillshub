const fs = require('fs');
const path = require('path');

const uiDir = path.join(__dirname, 'src/components/ui');
const files = fs.readdirSync(uiDir);

for (const file of files) {
  if (file.startsWith('Standard') && file.endsWith('.tsx')) {
    const filePath = path.join(uiDir, file);
    let content = fs.readFileSync(filePath, 'utf8');
    
    // Replace '../../ui/select' with './select'
    content = content.replace(/from '\.\.\/\.\.\/ui\/select'/g, "from './select'");
    // Also might have others, like '../../lib/utils' needs to be '../lib/utils' maybe? No wait.
    // admin/shared -> ../../lib/utils. 
    // From ui/ -> ../../lib/utils resolves to `src/lib/utils` if `ui/` is in `src/components/`. Yes! `src/components/ui` to `src/lib/utils` is `../../lib/utils`. That is correct!
    
    fs.writeFileSync(filePath, content);
  }
}
