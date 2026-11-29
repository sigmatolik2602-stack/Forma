import pg from 'pg';
import { resolve } from 'node:path';
import { openStore } from './core.js';

const tables=[
  'organizations','users','sessions','login_attempts','people','imports','documents','revisions',
  'batches','batch_items','ai_plans','templates','platform_admins','admin_proofs','admin_attempts','admin_audit',
  'automation_rules','automation_runs','payment_transactions','payment_events','telegram_codes','telegram_links',
  'telegram_updates','canvas_assets','template_favorites','organization_preferences','organization_audit',
  'template_revisions','gemini_settings','nvidia_settings','openrouter_settings',
];
const source=process.env.FORMA_DATABASE_URL,destination=process.argv[2];
if (!source||!destination) {
  console.error('Set FORMA_DATABASE_URL and run npm run migrate:postgres -- path/to/new-forma.db');
  process.exitCode=1;
} else {
  const client=new pg.Client({connectionString:source});
  const store=openStore(resolve(destination));
  try {
    await client.connect();
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    for (const table of tables) if (store.get(`SELECT 1 FROM ${table} LIMIT 1`)) throw Error('nonempty_destination');
    store.run('BEGIN IMMEDIATE');
    const counts=[];
    try {
      for (const table of tables) {
        if (!(await client.query('SELECT to_regclass($1) AS present',[table])).rows[0].present) continue;
        const columns=(await client.query(`SELECT * FROM "${table}" LIMIT 0`)).fields.map(field=>field.name);
        const allowed=new Set(store.all(`PRAGMA table_info(${table})`).map(field=>field.name));
        if (columns.some(column=>!allowed.has(column))) throw Error('unexpected_schema');
        const fields=columns.map(column=>'"'+column+'"').join(',');
        const placeholders=columns.map(()=>'?').join(',');
        const sql=`INSERT INTO ${table}(${fields}) VALUES(${placeholders})`;
        await client.query(`DECLARE forma_rows NO SCROLL CURSOR FOR SELECT ${fields} FROM "${table}"`);
        let total=0;
        while(true) {
          const result=await client.query('FETCH 100 FROM forma_rows');
          if (!result.rows.length) break;
          for(const row of result.rows) store.run(sql,...columns.map(column=>row[column]??null));
          total+=result.rows.length;
        }
        await client.query('CLOSE forma_rows');
        counts.push([table,total]);
      }
      store.run('COMMIT');
    } catch(error) {store.run('ROLLBACK');throw error;}
    await client.query('COMMIT');
    for(const [table,count] of counts) console.log(table,count);
  } catch(error) {
    console.error('Migration did not complete:', ['nonempty_destination','unexpected_schema'].includes(error.message)?error.message:error.code??error.name);
    process.exitCode=1;
  } finally {
    store.close();
    await client.end().catch(()=>{});
  }
}
