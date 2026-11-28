import { openStore, root } from './core.js';
import { enrollAdmin } from './integrations.js';
import { join } from 'node:path';

try { process.loadEnvFile(join(root,'.env')); }
catch (error) { if(error.code!=='ENOENT') throw error; }
const email=process.argv[2];
if (!email) {
  console.error('Usage: npm run admin:enroll -- owner@example.com');
  process.exitCode=1;
} else {
  const store=openStore(process.env.FORMA_DB||join(root,'data/forma.db'));
  try {console.log(enrollAdmin(store,email));}
  catch (error) {console.error(error.code||'Could not enroll MFA');process.exitCode=1;}
  finally {store.close();}
}
