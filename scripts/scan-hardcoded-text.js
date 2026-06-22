import fs from 'fs';
import path from 'path';

// Vietnamese characters regex
const vnRegex = /[àáảãạâầấẩẫậăằắẳẵặèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;

// Directories to scan
const directoriesToScan = ['src/components', 'src/pages', 'src/layouts'];

// Files to ignore
const ignoreFiles = [];

// Track issues
let totalIssues = 0;
const results = {};

function scanDirectory(dir) {
  if (!fs.existsSync(dir)) return;
  
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    
    if (stat.isDirectory()) {
      scanDirectory(fullPath);
    } else if (stat.isFile() && (fullPath.endsWith('.tsx') || fullPath.endsWith('.ts'))) {
      if (ignoreFiles.includes(path.basename(fullPath))) continue;
      scanFile(fullPath);
    }
  }
}

function scanFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    // Ignore comments
    if (line.trim().startsWith('//') || line.trim().startsWith('/*') || line.trim().startsWith('*')) {
      continue;
    }
    
    // Ignore console.log
    if (line.includes('console.log') || line.includes('console.error') || line.includes('console.warn')) {
      continue;
    }

    // Ignore lines that already use t( or i18n
    // Wait, wait... a line might have t() AND a hardcoded string. We should check if the line contains VN characters.
    if (vnRegex.test(line)) {
      // Check if it's inside t('
      // This is a naive check. We just flag lines containing Vietnamese text.
      if (!results[filePath]) {
        results[filePath] = [];
      }
      results[filePath].push({ line: i + 1, content: line.trim() });
      totalIssues++;
    }
  }
}

console.log('Scanning for hardcoded Vietnamese strings...');
for (const dir of directoriesToScan) {
  scanDirectory(dir);
}

// Print results
for (const [filePath, issues] of Object.entries(results)) {
  console.log(`\nFile: ${filePath} (${issues.length} issues)`);
  for (const issue of issues) {
    console.log(`  Line ${issue.line}: ${issue.content}`);
  }
}

console.log(`\nTotal hardcoded lines found: ${totalIssues}`);
