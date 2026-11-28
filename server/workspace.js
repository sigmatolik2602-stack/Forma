import { epoch, clean, fail, fold, id, now, scoped, member, page, profile, createUser, writable } from './core.js';
import { addDocument } from './documents.js';
import { builtIn } from './templates.js';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';

export function personData(input) {
  const name=clean(input.full_name);
  if (!name) fail(422,'name_required');
  return {full_name:name,group_name:clean(input.group_name,120),email:clean(input.email,254),
    category:clean(input.category,80)||'student'};
}

export function addPerson(store,org,input) {
  const person={id:id(),org,...personData(input),created:now()};
  store.run('INSERT INTO people(id,org,full_name,group_name,email,category,created) VALUES(?,?,?,?,?,?,?)',
    person.id,org,person.full_name,person.group_name,person.email,person.category,person.created);
  const rules=store.all('SELECT * FROM automation_rules WHERE org=? AND enabled=1',org);
  for (const rule of rules) {
    const owner=store.get('SELECT u.role,o.* FROM users u JOIN organizations o ON o.id=u.org WHERE u.id=?',rule.owner);
    if (!owner || !writable(owner) || !['owner','admin','editor'].includes(owner.role) || (rule.group_name && fold(rule.group_name)!==fold(person.group_name))) continue;
    const document=addDocument(store,org,{...JSON.parse(rule.payload),person_id:person.id});
    store.run('INSERT INTO automation_runs VALUES(?,?,?,?)',rule.id,person.id,document.id,now());
  }
  return person;
}

function csvRows(text) {
  const rows=[]; let row=[],value='',quoted=false;
  for (let i=0;i<text.length;i++) {
    const c=text[i];
    if (c==='"') { if (quoted&&text[i+1]==='"') {value+='"';i++;} else quoted=!quoted; }
    else if (!quoted&&c===',') {row.push(value);value='';}
    else if (!quoted&&(c==='\n'||c==='\r')) {
      if (c==='\r'&&text[i+1]==='\n') i++;
      rows.push([...row,value]);row=[];value='';
    } else value+=c;
    if (rows.length>5002) fail(413,'import_row_limit');
  }
  if (quoted) fail(422,'invalid_file');
  if (row.length||value) rows.push([...row,value]);
  return rows;
}

function cell(value) {
  if (value==null) return '';
  if (typeof value==='object') return value.text ?? value.result ?? value.richText?.map(part=>part.text).join('') ?? '';
  return String(value);
}

export function workspaceRoutes(api,store) {
  api.get('/organization',(req,res)=>res.json(profile(store,member(store,req))));
  api.put('/organization',(req,res)=>{
    const user=member(store,req,'manage');
    const row={name:clean(req.body.name,120),director:clean(req.body.director,150),contacts:clean(req.body.contacts,200),
      address:clean(req.body.address,250),number_prefix:clean(req.body.number_prefix,16),logo:req.body.logo??null};
    if (!row.name||!/^[a-z0-9-]*$/i.test(row.number_prefix)) fail(422,'invalid_organization');
    if (row.logo) scoped(store,'canvas_assets',row.logo,user.org);
    store.tx(()=>{
      store.run('UPDATE organizations SET name=? WHERE id=?',row.name,user.org);
      store.run('INSERT INTO organization_preferences VALUES(?,?) ON CONFLICT(org) DO UPDATE SET profile=excluded.profile',user.org,JSON.stringify(row));
    });
    res.json(row);
  });
  api.get('/organization/users',(req,res)=>res.json(store.all('SELECT id,role,email FROM users WHERE org=? ORDER BY email LIMIT ? OFFSET ?',
    member(store,req,'manage').org,...page(req.query))));
  const roles=['admin','editor','approver','viewer'];
  api.post('/organization/users',(req,res)=>{
    const user=member(store,req,'manage');
    if (!roles.includes(req.body.role)||(req.body.role==='admin'&&user.role!=='owner')) fail(403,'permission_denied');
    res.status(201).json(createUser(store,user.org,clean(req.body.email,254).toLowerCase(),String(req.body.password??''),req.body.role));
  });
  api.patch('/organization/users/:id',(req,res)=>{
    const user=member(store,req,'manage'),target=scoped(store,'users',req.params.id,user.org);
    if (user.role!=='owner'||target.role==='owner'||!roles.includes(req.body.role)) fail(403,'permission_denied');
    store.tx(()=>{
      store.run('UPDATE users SET role=? WHERE id=?',req.body.role,target.id);
      store.run('DELETE FROM sessions WHERE user_id=?',target.id);
    });
    res.json({id:target.id,role:req.body.role});
  });
  api.post('/organization/users/:id/revoke-sessions',(req,res)=>{
    const user=member(store,req,'manage'),target=scoped(store,'users',req.params.id,user.org);
    if (target.role==='owner'||(target.role==='admin'&&user.role!=='owner')) fail(403,'permission_denied');
    store.run('DELETE FROM sessions WHERE user_id=?',target.id);res.json({ok:true});
  });
  api.get('/people',(req,res)=>{
    const user=member(store,req),q=fold(req.query.q),group=fold(req.query.group),category=fold(req.query.category);
    const order={name:'FORMA_FOLD(full_name)',group:'FORMA_FOLD(group_name),FORMA_FOLD(full_name)',recent:'created DESC'}[req.query.order]||'created DESC';
    res.json(store.all(`SELECT * FROM people WHERE org=? AND (instr(FORMA_FOLD(full_name),?)>0 OR instr(FORMA_FOLD(email),?)>0)
      AND (?='' OR FORMA_FOLD(group_name)=?) AND (?='' OR FORMA_FOLD(category)=?) ORDER BY ${order},id LIMIT ? OFFSET ?`,
      user.org,q,q,group,group,category,category,...page(req.query)));
  });
  api.post('/people',(req,res)=>res.status(201).json(store.tx(()=>addPerson(store,member(store,req,'edit').org,req.body))));
  api.get('/people/:id',(req,res)=>res.json(scoped(store,'people',req.params.id,member(store,req).org)));
  api.put('/people/:id',(req,res)=>{
    const user=member(store,req,'edit'),person=scoped(store,'people',req.params.id,user.org),data=personData(req.body);
    store.run('UPDATE people SET full_name=?,group_name=?,email=?,category=? WHERE id=?',data.full_name,data.group_name,data.email,data.category,person.id);
    res.json({...person,...data});
  });
  api.post('/people/import',async(req,res)=>{
    const user=member(store,req,'edit');
    if (!Buffer.isBuffer(req.body)||req.body.length>4_000_000) fail(422,'invalid_file');
    let sheets;
    if (req.query.format==='xlsx') {
      const workbook=new ExcelJS.Workbook();
      try {
        const archive = await JSZip.loadAsync(req.body);
        const files = Object.values(archive.files);
        if (files.length>400||files.reduce((total,file)=>total+(file._data?.uncompressedSize??0),0)>32_000_000) fail(413,'file_too_large');
        await workbook.xlsx.load(req.body);
      } catch (error) {if(error.status) throw error;fail(422,'invalid_file');}
      sheets=workbook.worksheets.map(sheet=>{
        if (sheet.rowCount>5001||sheet.columnCount>100) fail(413,'import_row_limit');
        const rows=[];
        for (let n=1;n<=sheet.rowCount;n++) rows.push(sheet.getRow(n).values.slice(1).map(cell));
        return {name:sheet.name,rows};
      });
    } else sheets=[{name:'',rows:csvRows(req.body.toString('utf8').replace(/^\ufeff/,''))}];
    if (req.query.inspect==='true') return res.json({sheets:sheets.map(s=>({name:s.name,columns:s.rows[0]??[]}))});
    const rows=(sheets.find(sheet=>sheet.name===req.query.sheet)??sheets[0])?.rows??[];
    let mapping;
    try {mapping=req.query.mapping?JSON.parse(req.query.mapping):Object.fromEntries((rows[0]??[]).map((key,i)=>[key,i]));} catch {fail(422,'invalid_mapping');}
    if (!Number.isInteger(mapping?.full_name)) fail(422,'missing_full_name_column');
    const names=new Set(store.all('SELECT full_name,group_name FROM people WHERE org=?',user.org).map(entry=>fold(entry.full_name)+'\0'+fold(entry.group_name)));
    const accepted=[],errors=[];
    rows.slice(1).forEach((row,index)=>{
      if (!row.some(Boolean)) return;
      const data=Object.fromEntries(['full_name','group_name','email','category'].map(key=>[key,String(row[mapping[key]]??'')]));
      const key=fold(data.full_name.trim())+'\0'+fold(data.group_name.trim());
      if (!data.full_name.trim()||names.has(key)) errors.push({line:index+2,error:data.full_name.trim()?'duplicate':'invalid_person'});
      else {names.add(key);accepted.push(personData(data));}
    });
    const key=id();
    store.run('INSERT INTO imports VALUES(?,?,?,?,NULL)',key,user.org,JSON.stringify(accepted),epoch()+1800);
    res.json({id:key,count:accepted.length,sample:accepted.slice(0,10),errors});
  });
  api.post('/imports/:id/commit',(req,res)=>res.json(store.tx(()=>{
    const user=member(store,req,'edit'),plan=scoped(store,'imports',req.params.id,user.org);
    if (plan.result!==null) return {imported:plan.result};
    if (plan.expires<=epoch()) fail(409,'preview_expired');
    const rows=JSON.parse(plan.payload);
    let imported=0;
    for (const row of rows) {
      if (store.get('SELECT id FROM people WHERE org=? AND FORMA_FOLD(full_name)=? AND FORMA_FOLD(group_name)=? LIMIT 1',user.org,fold(row.full_name),fold(row.group_name))) continue;
      addPerson(store,user.org,row); imported++;
    }
    store.run('UPDATE imports SET result=? WHERE id=?',imported,plan.id);
    return {imported};
  })));
  api.get('/automations',(req,res)=>res.json(store.all('SELECT id,name,group_name,enabled,tested FROM automation_rules WHERE org=? ORDER BY name LIMIT ? OFFSET ?',member(store,req).org,...page(req.query))));
  api.post('/automations',(req,res)=>{
    const user=member(store,req,'edit'),name=clean(req.body.name,150),k=id();
    if (!name) fail(422,'title_required');
    const draft=builtIn(store,user,req.body.template_id,req.body.language??'ru')
      ??JSON.parse(scoped(store,'templates',req.body.template_id,user.org).payload);
    store.run('INSERT INTO automation_rules VALUES(?,?,?,?,?,?,0,0)',k,user.org,user.id,name,clean(req.body.group_name,120),JSON.stringify(draft));
    res.status(201).json({id:k});
  });
  api.post('/automations/:id/test',(req,res)=>{
    const rule=scoped(store,'automation_rules',req.params.id,member(store,req,'edit').org);
    store.run('UPDATE automation_rules SET tested=1 WHERE id=?',rule.id);
    res.json({title:JSON.parse(rule.payload).title,group_name:rule.group_name});
  });
  api.patch('/automations/:id',(req,res)=>{
    const rule=scoped(store,'automation_rules',req.params.id,member(store,req,'edit').org);
    if (req.body.enabled&&!rule.tested) fail(409,'automation_needs_test');
    store.run('UPDATE automation_rules SET enabled=? WHERE id=?',Number(Boolean(req.body.enabled)),rule.id);
    res.json({enabled:Boolean(req.body.enabled)});
  });
  api.get('/automations/:id/runs',(req,res)=>{
    const rule=scoped(store,'automation_rules',req.params.id,member(store,req).org);
    res.json(store.all('SELECT document_id,created FROM automation_runs WHERE rule_id=? ORDER BY created DESC LIMIT ? OFFSET ?',rule.id,...page(req.query)));
  });
}
