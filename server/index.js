import { readFileSync, writeFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import express from 'express';
import cookieParser from 'cookie-parser';
import QRCode from 'qrcode';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { root, id, now, clean, fail, epoch, token, hash, same, passwordHash, license, billing, openStore,
  member, scoped, createUser, session, page, fold } from './core.js';
import { addDocument, documentData, updateDocument, changeDocumentStatus, issueDocument, revokeDocument, pdfBytes, wordBytes } from './documents.js';
import { builtIn, listTemplates, saveTemplate, systemTemplates } from './templates.js';
import { workspaceRoutes } from './workspace.js';
import { assetRoutes, rasterPage } from './assets.js';
import { aiRoutes, logAiStartup } from './ai.js';
import { batchRoutes, workOnce } from './batches.js';
import { extraRoutes } from './integrations.js';
import { providerFetch } from './transport.js';

export function createApp({database=process.env.FORMA_DB||join(root,'data/forma.db'),transport=providerFetch,worker=true}={}) {
  const app=express(),api=express.Router(),store=openStore(database);
  app.disable('x-powered-by');
  if (process.env.FORMA_TRUST_PROXY) app.set('trust proxy',process.env.FORMA_TRUST_PROXY);
  app.use(cookieParser());
  app.use(express.json({limit:'2mb',verify:(req,_res,bytes)=>{if(req.url.startsWith('/api/v1/payments/webhook'))req.rawPayment=bytes;}}));
  app.use(express.raw({type:'*/*',limit:'8mb'}));
  app.use((req,res,next)=>{
    req.requestId=id();
    res.set({
      'X-Request-ID':req.requestId,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
      'Content-Security-Policy':"default-src 'self'; img-src 'self' data: blob:; style-src 'self'; style-src-attr 'unsafe-inline'; script-src 'self'; frame-src blob:; frame-ancestors 'none'; base-uri 'none'",
    });
    if (req.path.startsWith('/api/')) res.set('Cache-Control','no-store');
    if (!['GET','HEAD','OPTIONS'].includes(req.method) && req.get('origin')) {
      if (req.get('origin')!==baseUrl(req)) return next(Object.assign(Error('invalid_origin'),{status:403,code:'invalid_origin'}));
    }
    next();
  });
  function baseUrl(req) {
    return process.env.FORMA_PUBLIC_URL?.replace(/\/$/,'') || req.protocol+'://'+req.get('host');
  }

  const bootstrap=(email,password,name)=>store.tx(()=>{
    if (store.get('SELECT id FROM users LIMIT 1')) fail(409,'already_configured');
    const org=id();
    store.run("INSERT INTO organizations(id,name,expires) VALUES(?,?,?)",org,name,'2099-01-01T00:00:00Z');
    return createUser(store,org,email,password,'owner');
  });
  if (process.env.FORMA_BOOTSTRAP_EMAIL&&process.env.FORMA_BOOTSTRAP_PASSWORD&&!store.get('SELECT id FROM users LIMIT 1')) {
    bootstrap(clean(process.env.FORMA_BOOTSTRAP_EMAIL,254).toLowerCase(),process.env.FORMA_BOOTSTRAP_PASSWORD,process.env.FORMA_ORGANIZATION||'Atlas');
  }
  api.get('/health',(_req,res)=>res.json({status:'ok'}));
  api.get('/auth/setup',(_req,res)=>res.json({required:!store.get('SELECT id FROM users LIMIT 1')}));
  api.post('/auth/setup',(req,res)=>{
    const user=bootstrap(clean(req.body.email,254).toLowerCase(),String(req.body.password??''),clean(req.body.name,120)||'Atlas');
    session(store,res,req,user);res.status(201).json({email:user.email});
  });
  api.post('/auth/login',(req,res)=>{
    const email=clean(req.body.email,254).toLowerCase(),password=String(req.body.password??'');
    if (password.length>256) fail(401,'bad_credentials');
    const ip=req.ip??'unknown';
    store.run('DELETE FROM login_attempts WHERE time<?',epoch()-300);
    if (store.get('SELECT count(*) AS count FROM login_attempts WHERE ip=?',ip).count>=20) fail(429,'too_many_attempts');
    const found=store.get('SELECT * FROM users WHERE email=?',email);
    const digest=passwordHash(password,found?.salt??'00'.repeat(16));
    if (!found||!same(digest,found.password)) {
      store.run('INSERT INTO login_attempts VALUES(?,?)',ip,epoch());fail(401,'bad_credentials');
    }
    session(store,res,req,found);res.json({email});
  });
  api.post('/auth/logout',(req,res)=>{
    if (req.cookies.forma_session) store.run('DELETE FROM sessions WHERE token=?',hash(req.cookies.forma_session));
    res.clearCookie('forma_session').json({ok:true});
  });
  api.get('/me',(req,res)=>{
    const user=member(store,req);
    res.json({email:user.email,role:user.role,name:user.name,expires:user.expires,license:license(user),
      platform_admin:Boolean(store.get('SELECT 1 FROM platform_admins WHERE user_id=?',user.id))});
  });
  api.get('/license',(req,res)=>{
    const user=member(store,req);
    res.json({status:license(user),expires_at:user.expires,grace_until:user.grace_until,billing_enabled:billing()});
  });
  api.get('/dashboard',(req,res)=>{
    const user=member(store,req),counts=field=>store.get(`SELECT count(*) AS count FROM ${field} WHERE org=?`,user.org).count;
    const month=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tashkent',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()).slice(0,7);
    res.json({documents:counts('documents'),people:counts('people'),templates:counts('templates')+systemTemplates.length,
      monthly:store.get('SELECT count(*) AS count FROM documents WHERE org=? AND substr(created,1,7)=?',user.org,month).count,
      recent:store.all('SELECT * FROM documents WHERE org=? ORDER BY created DESC LIMIT 5',user.org),
      favorites:listTemplates(store,user,true)});
  });
  api.get('/templates',(req,res)=>res.json(listTemplates(store,member(store,req))));
  api.post('/templates',(req,res)=>res.status(201).json(store.tx(()=>saveTemplate(store,member(store,req,'edit'),req.body))));
  api.get('/templates/:id',(req,res)=>{
    const row=scoped(store,'templates',req.params.id,member(store,req).org);
    res.json({...JSON.parse(row.payload),id:row.id,status:row.status,version:row.version});
  });
  api.patch('/templates/:id',(req,res)=>res.json(store.tx(()=>saveTemplate(store,member(store,req,'edit'),req.body,req.params.id))));
  api.post('/templates/:id/approve',(req,res)=>res.json(store.tx(()=>saveTemplate(store,member(store,req,'issue'),req.body,req.params.id,true))));
  api.post('/templates/:id/duplicate',(req,res)=>res.status(201).json(store.tx(()=>{
    const user=member(store,req,'edit');
    const draft=builtIn(store,user,req.params.id,req.query.language??'ru')??JSON.parse(scoped(store,'templates',req.params.id,user.org).payload);
    return saveTemplate(store,user,draft);
  })));
  api.get('/templates/:id/versions',(req,res)=>{
    const row=scoped(store,'templates',req.params.id,member(store,req).org);
    res.json(store.all('SELECT * FROM template_revisions WHERE template_id=? ORDER BY version DESC LIMIT 100',row.id)
      .map(item=>({version:item.version,document:{...JSON.parse(item.payload),id:row.id,status:item.status},created:item.created})));
  });
  api.put('/templates/:id/favorite',(req,res)=>{
    const user=member(store,req),key=req.params.id;
    if (!systemTemplates.some(item=>item.id===key)) scoped(store,'templates',key,user.org);
    if (req.body.favorite) store.run('INSERT OR IGNORE INTO template_favorites VALUES(?,?,?)',user.id,key,now());
    else store.run('DELETE FROM template_favorites WHERE user_id=? AND template_id=?',user.id,key);
    res.json({favorite:Boolean(req.body.favorite)});
  });
  api.get('/documents',(req,res)=>{
    const user=member(store,req),q=fold(req.query.q);
    res.json(store.all(`SELECT * FROM documents WHERE org=? AND (?=0 OR status IN ('issued','revoked')) AND (
      instr(FORMA_FOLD(title),?)>0 OR instr(FORMA_FOLD(number),?)>0 OR instr(FORMA_FOLD(recipient),?)>0)
      ORDER BY created DESC,id DESC LIMIT ? OFFSET ?`,user.org,Number(req.query.archive==='true'),q,q,q,...page(req.query)));
  });
  api.post(['/documents/preview','/documents/preview-pdf'],async(req,res)=>{
    const user=member(store,req,'edit');
    const doc=documentData(store,user.org,req.body);
    const bytes=await pdfBytes(store,{...doc,org:user.org,layout:doc.layout?JSON.stringify(doc.layout):null},baseUrl(req));
    res.type('pdf').send(bytes);
  });
  async function downloadPng(req,res,doc) {
    const layout=typeof doc.layout==='string'?JSON.parse(doc.layout):doc.layout;
    const sheet=Number(req.query.page??1);
    if (!layout || !Number.isInteger(sheet) || sheet<1 || sheet>1+(layout.pages?.length??0)) fail(422,'invalid_document_properties');
    const pdf=await pdfBytes(store,{...doc,layout:JSON.stringify(layout)},baseUrl(req));
    res.attachment('forma-page-'+sheet+'.png').send(await rasterPage(pdf,sheet));
  }
  api.post('/documents/export-png',async(req,res)=>{
    const user=member(store,req,'edit');
    await downloadPng(req,res,{...documentData(store,user.org,req.body),org:user.org});
  });
  api.post('/documents/export-docx',async(req,res)=>{
    const user=member(store,req,'edit');
    const doc=documentData(store,user.org,req.body);
    if (doc.mode!=='flow') fail(422,'invalid_document_properties');
    res.attachment('forma.docx').send(await wordBytes({...doc,org:user.org},store));
  });
  api.get('/documents/:id/qr',async(req,res)=>{
    const doc=scoped(store,'documents',req.params.id,member(store,req).org);
    if (!doc.token) fail(404,'not_found');
    res.type('png').send(await QRCode.toBuffer(baseUrl(req)+'/verify.html?t='+doc.token));
  });
  api.get('/documents/:id/png',async(req,res)=>{
    const user=member(store,req);
    await downloadPng(req,res,scoped(store,'documents',req.params.id,user.org));
  });
  api.get('/documents/:id',(req,res)=>res.json(scoped(store,'documents',req.params.id,member(store,req).org)));
  api.post('/documents',(req,res)=>{
    const user=member(store,req,'edit');
    res.status(201).json(store.tx(()=>addDocument(store,user.org,req.body,user.id)));
  });
  api.patch('/documents/:id',(req,res)=>{
    const user=member(store,req,'edit');
    res.json(store.tx(()=>updateDocument(store,user.org,req.params.id,req.body,user.id)));
  });
  api.post('/documents/:id/status',(req,res)=>{
    const user=member(store,req,req.body.status==='review'?'edit':'issue');
    res.json(store.tx(()=>changeDocumentStatus(store,user,req.params.id,req.body.version,req.body.status)));
  });
  api.post('/documents/:id/issue',(req,res)=>res.json(store.tx(()=>issueDocument(store,member(store,req,'issue'),req.params.id,req.body.version,req.body.parameters))));
  api.post('/documents/:id/revoke',(req,res)=>res.json(store.tx(()=>revokeDocument(store,member(store,req,'issue'),req.params.id))));
  api.get('/documents/:id/versions',(req,res)=>{
    const doc=scoped(store,'documents',req.params.id,member(store,req).org);
    res.json(store.all(`SELECT r.version,r.snapshot,r.created,r.reason,u.email AS author FROM revisions r
      LEFT JOIN users u ON u.id=r.author_id AND u.org=? WHERE r.document_id=? ORDER BY r.version DESC LIMIT 100`,doc.org,doc.id)
      .map(({version,snapshot,created,reason,author})=>({version,document:JSON.parse(snapshot),created,reason,author,size:Buffer.byteLength(snapshot)})));
  });
  api.get('/documents/:id/versions/:version/pdf',async(req,res)=>{
    const doc=scoped(store,'documents',req.params.id,member(store,req).org);
    const row=store.get('SELECT snapshot FROM revisions WHERE document_id=? AND version=?',doc.id,req.params.version);
    if (!row) fail(404,'not_found');
    res.type('pdf').send(await pdfBytes(store,{...JSON.parse(row.snapshot),org:doc.org},baseUrl(req)));
  });
  for (const format of ['pdf','docx']) api.get('/documents/:id/'+format,async(req,res)=>{
    const doc=scoped(store,'documents',req.params.id,member(store,req).org);
    if (req.query.version!==undefined&&String(doc.version)!==req.query.version) fail(409,'version_conflict_or_locked');
    const data=format==='pdf'?await pdfBytes(store,doc,baseUrl(req)):await wordBytes(doc,store);
    res.attachment('forma-'+doc.id+'.'+format).send(data);
  });
  api.get('/verify/:token',(req,res)=>{
    const row=store.get('SELECT issuer,category,number,issued,status FROM documents WHERE token=?',req.params.token);
    if (!row) fail(404,'not_found');
    res.json(row);
  });
  workspaceRoutes(api,store);
  const asset=assetRoutes(api,store),batch=batchRoutes(api,store,baseUrl);
  aiRoutes(api,store,transport,batch,asset);
  extraRoutes(api,store,baseUrl,transport);
  api.use((_req,_res,next)=>next(Object.assign(Error('not_found'),{status:404,code:'not_found'})));
  app.use('/api/v1',api);
  app.use('/fonts',express.static(join(root,'server','fonts'),{maxAge:'7d'}));
  app.use(express.static(join(root,'frontend')));
  app.use((error,req,res,_next)=>{
    const status=error.status>=400&&error.status<=599?error.status:500;
    const code=status===500?'error':error.code||'invalid_request';
    if (status===500) console.error('Request failed',req.requestId,error.name);
    res.status(status).json({code,message:code,details:status===409?error.details??null:null,request_id:req.requestId});
  });
  let interval;
  if (worker) interval=setInterval(()=>{
    try {for (let n=0;n<25;n++) if (!workOnce(store)) break;}
    catch (error) {console.error('Batch worker failed',error.name);}
  },500).unref();
  return {app,store,close(){clearInterval(interval);store.close();}};
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const localConfig=join(root,'Forma.local.env');
  try {
    writeFileSync(localConfig,readFileSync(join(root,'Forma.env.example')),{flag:'wx',mode:0o600});
  } catch (error) {
    if (error.code!=='EEXIST' && error.code!=='EROFS' && error.code!=='EACCES') throw error;
  }
  try {
    for (const [name,value] of Object.entries(parseEnv(readFileSync(localConfig,'utf8')))) {
      if (value.trim() && process.env[name]===undefined) process.env[name]=value;
    }
  } catch (error) {
    if (error.code!=='ENOENT') throw error;
  }
  try { process.loadEnvFile(join(root,'.env')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  if (process.env.FORMA_DATABASE_URL) throw Error('The JavaScript server uses SQLite. Unset FORMA_DATABASE_URL and use FORMA_DB.');
  const {app}=createApp();
  logAiStartup();
  const port=Number(process.env.PORT||process.env.FORMA_PORT||8000),host=process.env.FORMA_HOST_BIND||'127.0.0.1';
  app.listen(port,host,()=>console.log(`Forma · Atlas  http://${host==='0.0.0.0'?'localhost':host}:${port}`));
}
