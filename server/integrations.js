import { createHmac, randomBytes } from 'node:crypto';
import { billing, clean, createUser, epoch, fail, hash, id, license, member, now, same, scoped, token, writable } from './core.js';
import { addDocument } from './documents.js';
import { builtIn } from './templates.js';

function otp(secret,counter) {
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits=secret.replace(/=/g,'').toUpperCase().split('').map(char=>alphabet.indexOf(char).toString(2).padStart(5,'0')).join('');
  const key=Buffer.from((bits.match(/.{8}/g)??[]).map(value=>parseInt(value,2)));
  const buffer=Buffer.alloc(8);buffer.writeBigUInt64BE(BigInt(counter));
  const digest=createHmac('sha1',key).update(buffer).digest();
  return String((digest.readUInt32BE(digest.at(-1)&15)&0x7fffffff)%1000000).padStart(6,'0');
}
export function enrollAdmin(store,email) {
  const user=store.get('SELECT id FROM users WHERE email=?',clean(email,254).toLowerCase());
  if (!user) fail(404,'not_found');
  if (store.get('SELECT 1 FROM platform_admins WHERE user_id=?',user.id)) fail(409,'already_configured');
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const secret=randomBytes(20).reduce((bits,byte)=>bits+byte.toString(2).padStart(8,'0'),'').match(/.{5}/g)
    .map(value=>alphabet[parseInt(value,2)]).join('');
  store.run('INSERT INTO platform_admins VALUES(?,?,-1)',user.id,secret);
  return secret;
}

export function extraRoutes(api,store,baseUrl) {
  function admin(req,proof=true) {
    const user=member(store,req),record=store.get('SELECT * FROM platform_admins WHERE user_id=?',user.id);
    if (!record) fail(403,'permission_denied');
    const session=hash(req.cookies.forma_session);
    if (proof&&!store.get('SELECT 1 FROM admin_proofs WHERE session=? AND expires>?',session,epoch())) fail(403,'mfa_required');
    return {user,record,session};
  }
  api.post('/admin/mfa',(req,res)=>{
    const {user,record,session}=admin(req,false),code=String(req.body.code??'');
    const time=Math.floor(epoch()/30);
    store.run('DELETE FROM admin_attempts WHERE time<?',epoch()-300);
    if (store.get('SELECT count(*) AS count FROM admin_attempts WHERE user_id=?',user.id).count>=8) fail(429,'too_many_attempts');
    const tick=[time-1,time,time+1].find(counter=>counter>record.last_counter&&same(otp(record.secret,counter),code));
    if (tick===undefined) {
      store.run('INSERT INTO admin_attempts VALUES(?,?)',user.id,epoch());
      fail(401,'invalid_mfa');
    }
    store.tx(()=>{
      store.run('UPDATE platform_admins SET last_counter=? WHERE user_id=?',tick,user.id);
      store.run('INSERT INTO admin_proofs VALUES(?,?) ON CONFLICT(session) DO UPDATE SET expires=excluded.expires',session,epoch()+900);
    });
    res.json({verified:true});
  });
  api.get('/admin/organizations',(req,res)=>{
    admin(req);
    res.json(store.all('SELECT o.*,(SELECT count(*) FROM users u WHERE u.org=o.id) AS users FROM organizations o ORDER BY o.name LIMIT 100')
      .map(org=>({...org,status:license(org)})));
  });
  function log(actor,org,operation,reason,expires) {
    store.run('INSERT INTO admin_audit VALUES(?,?,?,?,?,?,?,?,?)',id(),actor.id,org.id,operation,reason,org.expires,org.suspended,expires,now());
  }
  api.post('/admin/organizations',(req,res)=>res.status(201).json(store.tx(()=>{
    const {user}=admin(req),key=id(),name=clean(req.body.name,120),expires=clean(req.body.expires,80),reason=clean(req.body.reason,500);
    if (!name||reason.length<3||!(Date.parse(expires)>Date.now())) fail(422,'invalid_organization');
    store.run('INSERT INTO organizations(id,name,expires,lifecycle) VALUES(?,?,?,?)',key,name,expires,req.body.trial?'trial':'standard');
    const owner=createUser(store,key,clean(req.body.email,254).toLowerCase(),String(req.body.password??''),'owner');
    log(user,{id:key,expires,suspended:0},'create',reason,expires);
    return {id:key,owner};
  })));
  const modify=(req,res,operation)=>res.json(store.tx(()=>{
    const {user}=admin(req),org=store.get('SELECT * FROM organizations WHERE id=?',req.params.id);
    if (!org) fail(404,'not_found');
    const reason=clean(req.body.reason,500),expires=clean(req.body.expires,80);
    if (reason.length<3) fail(422,'reason_required');
    if (operation==='archive') {
      if (req.body.name!==org.name) fail(422,'organization_confirmation_required');
      store.run("UPDATE organizations SET lifecycle='archived' WHERE id=?",org.id);
    } else if (operation==='extend') {
      if (!(Date.parse(expires)>Math.max(Date.now(),Date.parse(org.expires)))) fail(422,'extension_must_increase');
      store.run("UPDATE organizations SET expires=?, lifecycle=CASE WHEN lifecycle='trial' THEN 'standard' ELSE lifecycle END WHERE id=?",expires,org.id);
    } else if (operation==='grace') {
      if (!(Date.parse(expires)>Math.max(Date.now(),Date.parse(org.expires)))||Date.parse(expires)-Date.parse(org.expires)>30*86400000) fail(422,'invalid_grace_expiry');
      store.run('UPDATE organizations SET grace_until=? WHERE id=?',expires,org.id);
    } else store.run('UPDATE organizations SET suspended=? WHERE id=?',Number(operation==='suspend'),org.id);
    log(user,org,operation,reason,expires||org.expires);
    return {ok:true};
  }));
  api.post('/admin/organizations/:id/archive',(req,res)=>modify(req,res,'archive'));
  for (const op of ['extend','grace','suspend','resume']) api.post('/admin/licenses/:id/'+op,(req,res)=>modify(req,res,op));
  api.get('/admin/audit',(req,res)=>{admin(req);res.json(store.all('SELECT * FROM admin_audit ORDER BY created DESC LIMIT 50'));});
  api.get('/admin/payment-events',(req,res)=>{
    admin(req);res.json(store.all('SELECT e.id,e.created,e.action,e.transaction_id,t.org FROM payment_events e JOIN payment_transactions t ON e.transaction_id=t.id ORDER BY e.created DESC LIMIT 50'));
  });
  api.post('/payments/webhook',(req,res)=>{
    const key=process.env.FORMA_PAYMENT_WEBHOOK_KEY??'';
    if (!billing()||key.length<32) fail(503,'payments_unavailable');
    const timestamp=req.get('X-Forma-Timestamp')??'',signature=req.get('X-Forma-Signature')??'';
    const raw=req.rawPayment??(Buffer.isBuffer(req.body)?req.body:null);
    if (!raw||!/^\d{10}$/.test(timestamp)||Math.abs(epoch()-Number(timestamp))>300||
      !same(createHmac('sha256',key).update(timestamp+'.').update(raw).digest('hex'),signature)) fail(401,'invalid_signature');
    let body;
    try {body=JSON.parse(raw);} catch {fail(422,'invalid_payment');}
    if (!['paid','cancelled','refunded'].includes(body.action)||!body.event_id||!body.transaction_id||
      !Number.isInteger(body.days)||body.days<0||body.days>366||((body.days>0)!==(body.action==='paid'))) fail(422,'invalid_payment');
    res.json(store.tx(()=>{
      const digest=hash(JSON.stringify(body)),previous=store.get('SELECT * FROM payment_events WHERE id=?',body.event_id);
      if (previous) {if (previous.digest!==digest) fail(409,'payment_event_conflict');return {accepted:true};}
      const org=store.get('SELECT * FROM organizations WHERE id=?',body.organization_id),transaction=store.get('SELECT * FROM payment_transactions WHERE id=?',body.transaction_id);
      if (!org) fail(404,'not_found');
      if (transaction&&transaction.org!==org.id) fail(409,'payment_event_conflict');
      if (!transaction) {
        store.run('INSERT INTO payment_transactions VALUES(?,?,?)',body.transaction_id,org.id,body.action);
        if (body.action==='paid') store.run('UPDATE organizations SET expires=? WHERE id=?',new Date(Math.max(Date.now(),Date.parse(org.expires))+body.days*86400000).toISOString(),org.id);
      } else if (body.action!=='paid') store.run('UPDATE payment_transactions SET status=? WHERE id=?',body.action,body.transaction_id);
      store.run('INSERT INTO payment_events VALUES(?,?,?,?,?)',body.event_id,body.transaction_id,digest,body.action,now());
      return {accepted:true};
    }));
  });
  const telegram=()=>/^[\w]{5,32}$/.test(process.env.FORMA_TELEGRAM_BOT??'')&&/^[\w-]{24,256}$/.test(process.env.FORMA_TELEGRAM_WEBHOOK_SECRET??'');
  api.get('/telegram',(req,res)=>{
    const user=member(store,req);
    res.json({configured:telegram(),linked:Boolean(store.get('SELECT 1 FROM telegram_links WHERE user_id=?',user.id))});
  });
  api.post('/telegram/link',(req,res)=>{
    if (!telegram()) fail(503,'telegram_unavailable');
    const user=member(store,req),code=token();
    store.tx(()=>{
      store.run('DELETE FROM telegram_codes WHERE user_id=? OR expires<=?',user.id,epoch());
      store.run('INSERT INTO telegram_codes VALUES(?,?,?)',hash(code),user.id,epoch()+600);
    });
    res.json({url:'https://t.me/'+process.env.FORMA_TELEGRAM_BOT+'?start='+code});
  });
  api.delete('/telegram/link',(req,res)=>{
    const user=member(store,req);
    store.tx(()=>{for(const table of ['telegram_codes','telegram_links'])store.run(`DELETE FROM ${table} WHERE user_id=?`,user.id);});
    res.json({linked:false});
  });
  api.post('/telegram/webhook',(req,res)=>{
    if (!telegram()) fail(503,'telegram_unavailable');
    if (!same(req.get('X-Telegram-Bot-Api-Secret-Token')??'',process.env.FORMA_TELEGRAM_WEBHOOK_SECRET)) fail(401,'invalid_signature');
    const {update_id:updated,message}=req.body,chat=message?.chat;
    if (!Number.isSafeInteger(updated)||!Number.isSafeInteger(chat?.id)||chat.type!=='private'||chat.id!==message.from?.id) return res.json({ok:true});
    res.json(store.tx(()=>{
      if (!store.run('INSERT OR IGNORE INTO telegram_updates VALUES(?,?)',updated,epoch()).changes) return {ok:true};
      const reply=text=>({method:'sendMessage',chat_id:chat.id,text});
      const [command,argument]=String(message.text??'').trim().split(/\s+/,2),key=String(chat.id);
      if (command==='/start'&&argument) {
        const claim=store.get('SELECT * FROM telegram_codes WHERE hash=? AND expires>?',hash(argument),epoch());
        const linked=store.get('SELECT user_id FROM telegram_links WHERE chat_id=?',key);
        if (!claim||(linked&&linked.user_id!==claim.user_id)) return reply('Запросите новую ссылку в Forma.');
        store.run('DELETE FROM telegram_links WHERE user_id=?',claim.user_id);
        store.run('INSERT INTO telegram_links VALUES(?,?)',key,claim.user_id);
        store.run('DELETE FROM telegram_codes WHERE hash=?',claim.hash);
        return reply('Telegram привязан к Forma.');
      }
      const user=store.get('SELECT o.*,u.org,u.role FROM telegram_links l JOIN users u ON u.id=l.user_id JOIN organizations o ON o.id=u.org WHERE chat_id=?',key);
      if (!user) return reply('Привяжите Telegram в настройках Forma.');
      if (command==='/status') return reply('Лицензия: '+license(user));
      if (command==='/draft'&&writable(user)&&['owner','admin','editor'].includes(user.role)) {
        const template=builtIn(store,user,argument,'ru');
        if (template) return reply('Черновик сохранён в Forma. '+baseUrl(req)+'/?document='+addDocument(store,user.org,template).id);
      }
      return reply('Команды: /status, /draft certificate, /draft letter.');
    }));
  });
}
