import fs from 'fs';

const file = 'scripts/migrate-to-postgres.ts';
let source = fs.readFileSync(file, 'utf8');

const oldCode = `      for (const h of o.history) {
        await client.query(
          \`INSERT INTO order_history (order_id, status, note, actor_name, created_at) VALUES ($1,$2,$3,$4,$5)\`,
          [toDeterministicUuid(o.id), h.status, h.note, h.actorName, h.timestamp]
        );
      }`;

const newCode = `      for (const [index, h] of o.history.entries()) {
        const historyId = toDeterministicUuid(\`order-history:\${o.id}:\${index}:\${h.timestamp}:\${h.status}\`);
        await client.query(
          \`INSERT INTO order_history (id, order_id, status, note, actor_name, created_at) VALUES ($1,$2,$3,$4,$5,$6)
           ON CONFLICT (id) DO NOTHING\`,
          [historyId, toDeterministicUuid(o.id), h.status, h.note, h.actorName, h.timestamp]
        );
      }`;

if (!source.includes(oldCode)) {
  console.error('ERROR: Expected original code was not found. No changes made.');
  process.exit(1);
}

source = source.replace(oldCode, newCode);
fs.writeFileSync(file, source, 'utf8');
console.log('SUCCESS: order_history migration updated.');
