// Copies a SQLite database (including anything still in its WAL file) to a new path.
// Usage: node scripts/export-db.mjs <from> <to>
import { DatabaseSync } from "node:sqlite";

const [from, to] = process.argv.slice(2);
if (!from || !to) {
  console.error("usage: node scripts/export-db.mjs <from> <to>");
  process.exit(1);
}
const db = new DatabaseSync(from);
db.exec(`VACUUM INTO '${to.replace(/'/g, "''")}'`);
db.close();
console.log(`Copied ${from} -> ${to}`);
