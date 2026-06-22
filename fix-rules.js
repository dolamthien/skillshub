import fs from 'fs';
let content = fs.readFileSync('firestore.rules', 'utf8');
content = content.replace(/allow read: if isSignedIn\(\);/g, "allow get: if isSignedIn();\n      allow list: if isNormalUser() || isAdmin();");
fs.writeFileSync('firestore.rules', content);
