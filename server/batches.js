import JSZip from 'jszip';
import { epoch, fail, fold, id, member, page, scoped, writable } from './core.js';
import { addDocument, documentData, issueDocument, pdfBytes } from './documents.js';

export function batchRoutes(api,store,baseUrl) {
  const preview=(user,input)=>{
    const doc=documentData(store,user.org,input.document??{});
    const requested=[input.group_name,...(Array.isArray(input.groups)?input.groups:[])].map(fold).filter(Boolean);
    const peopleIds=Array.isArray(input.person_ids)?input.person_ids:[];
    if (!requested.length&&!peopleIds.length) fail(422,'group_required');
    const people=store.all('SELECT id,full_name,group_name FROM people WHERE org=?',user.org)
      .filter(person=>requested.includes(fold(person.group_name))||peopleIds.includes(person.id));
    if (!people.length) fail(422,'empty_group');
    if (people.length>5000) fail(422,'batch_limit');
    const fields=[doc.body,...(doc.layout?[doc.layout,...doc.layout.pages].flatMap(p=>p.elements.flatMap(e=>[e.text,...(e.cells??[]).flat()])):[])].join(' ');
    const groupOverrides=Object.fromEntries(Object.entries(input.group_overrides??{}).map(([name,value])=>[fold(name),value]));
    const list=people.map(person=>({...person,parameters:{...input.parameters,...groupOverrides[fold(person.group_name)],...input.person_overrides?.[person.id]}}));
    const missing=list.filter(person=>/\{\{\s*contract\.amount/.test(fields)&&!person.parameters['contract.amount']
      ||/\{\{\s*person\.group/.test(fields)&&!person.group_name);
    const key=id();
    store.run('INSERT INTO batches VALUES(?,?,?,?,?,?)',key,user.org,JSON.stringify({document:doc,people:list,missing:missing.length}),'preview',epoch(),user.id);
    const names=people.map(p=>p.full_name).sort((a,b)=>a.length-b.length);
    return {id:key,count:people.length,sample:[names[0],names.at(-1)],missing:missing.length,missing_sample:missing.slice(0,10).map(p=>p.full_name)};
  };
  api.post('/batches/preview',(req,res)=>res.json(preview(member(store,req,'issue'),req.body)));
  api.post('/batches',(req,res)=>res.status(202).json(store.tx(()=>{
    const user=member(store,req,'issue'),row=scoped(store,'batches',req.body.id,user.org);
    if (row.creator!==user.id) fail(404,'not_found');
    if (row.status==='preview') {
      if (epoch()-row.created>1800) fail(409,'preview_expired');
      const payload=JSON.parse(row.payload);
      if (payload.missing) fail(422,'unfilled_variable');
      payload.people.forEach((_,index)=>store.run("INSERT INTO batch_items VALUES(?,?,'pending',NULL,NULL)",row.id,index));
      store.run("UPDATE batches SET status='queued' WHERE id=?",row.id);
    }
    return {id:row.id};
  })));
  api.get('/batches',(req,res)=>res.json(store.all("SELECT id,status,created FROM batches WHERE org=? AND status!='preview' ORDER BY created DESC LIMIT ? OFFSET ?",member(store,req).org,...page(req.query))));
  api.get('/batches/:id',(req,res)=>{
    const row=scoped(store,'batches',req.params.id,member(store,req).org);
    const totals=(column,filter='')=>Object.fromEntries(store.all(`SELECT ${column} AS field,count(*) AS count FROM batch_items WHERE batch_id=? ${filter} GROUP BY ${column}`,row.id).map(item=>[item.field,item.count]));
    res.json({id:row.id,status:row.status,counts:totals('status'),errors:totals('error',"AND status='error'")});
  });
  for (const action of ['resume','cancel']) api.post('/batches/:id/'+action,(req,res)=>res.json(store.tx(()=>{
    const row=scoped(store,'batches',req.params.id,member(store,req,'issue').org);
    if (action==='resume'&&row.status==='blocked') store.run("UPDATE batches SET status='queued' WHERE id=?",row.id);
    if (action==='cancel'&&['queued','blocked'].includes(row.status)) {
      store.run("UPDATE batches SET status='cancelled' WHERE id=?",row.id);
      store.run("UPDATE batch_items SET status='cancelled' WHERE batch_id=? AND status='pending'",row.id);
    }
    return {id:row.id};
  })));
  api.get('/batches/:id/zip',async(req,res)=>{
    const row=scoped(store,'batches',req.params.id,member(store,req).org),zip=new JSZip();
    const docs=store.all("SELECT d.* FROM batch_items i JOIN documents d ON i.document_id=d.id WHERE i.batch_id=? AND i.status='issued' AND d.org=? ORDER BY i.item LIMIT 100 OFFSET ?",row.id,row.org,page(req.query)[1]);
    for (const doc of docs) zip.file('forma-'+doc.id+'.pdf',await pdfBytes(store,doc,baseUrl(req)));
    res.attachment('forma-batch.zip').send(await zip.generateAsync({type:'nodebuffer'}));
  });
  return preview;
}

export function workOnce(store) {
  return store.tx(()=>{
    const row=store.get(`SELECT b.*,o.name,o.suspended,o.expires,o.lifecycle,o.grace_until,u.role FROM batches b
      JOIN organizations o ON o.id=b.org JOIN users u ON u.id=b.creator WHERE b.status='queued' ORDER BY b.created LIMIT 1`);
    if (!row) return false;
    if (!writable(row)||!['owner','admin','approver'].includes(row.role)) {
      store.run("UPDATE batches SET status='blocked' WHERE id=?",row.id);return true;
    }
    const pending=store.get("SELECT item FROM batch_items WHERE batch_id=? AND status='pending' ORDER BY item LIMIT 1",row.id);
    if (!pending) {store.run("UPDATE batches SET status='completed' WHERE id=?",row.id);return true;}
    const payload=JSON.parse(row.payload),person=payload.people[pending.item];
    store.run('SAVEPOINT process_item');
    try {
      const doc=addDocument(store,row.org,{...payload.document,person_id:person.id});
      issueDocument(store,row,doc.id,doc.version,person.parameters??{},person);
      store.run("UPDATE batch_items SET status='issued',document_id=? WHERE batch_id=? AND item=?",doc.id,row.id,pending.item);
    } catch (error) {
      store.run('ROLLBACK TO process_item');
      store.run("UPDATE batch_items SET status='error',error=? WHERE batch_id=? AND item=?",error.code??'error',row.id,pending.item);
    }
    store.run('RELEASE process_item');
    return true;
  });
}
