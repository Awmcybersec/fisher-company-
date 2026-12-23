import fs from 'fs';
const data = JSON.parse(fs.readFileSync('data/store.json', 'utf8'));
console.log('STORE DATA SECTIONS:');
for (const [key, value] of Object.entries(data)) {
  console.log(`${key}: ${Array.isArray(value) ? value.length + ' records' : typeof value}`);
}
