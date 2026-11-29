import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server/index.js';
import { workOnce } from '../server/batches.js';
import { createHmac, createCipheriv, randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { masterFile } from '../server/core.js';

const directory=await mkdtemp(join(tmpdir(),'forma-node-test-'));
const external=async(url,options)=>{
  if (options.method!=='POST') {
    if (options.headers?.['x-goog-api-key']==='rejected.test.key') return Response.json({}, {status:401});
    return Response.json({supportedGenerationMethods:['generateContent']});
  }
  const body=JSON.parse(options.body);
  let data={action:'add_person',full_name:'Аида',group_name:'Python'};
  if (body.max_tokens===8) data={ok:true};
  if (JSON.stringify(body).includes('connectivity check')) data={ready:true};
  if (JSON.stringify(body).includes('Создай шаблон справки')) data={
    action:'create_template',title:'Справка Atlas',body:'Текст справки',category:'reference',mode:'canvas'
  };
  if (JSON.stringify(body).includes('голубым')) data={message:'Подготовлено',edits:[{action:'background',color:'#eef5ff'}]};
  if (JSON.stringify(body).includes('Измени второй блок')) data={message:'Заменён второй блок',operations:[
    {op:'replace_flow_blocks',start:1,count:1,blocks:[{type:'paragraph',content:[{type:'text',text:'Только второй блок'}]}]}
  ]};
  return Response.json((url.includes('nvidia')||url.includes('openrouter.ai'))?{choices:[{message:{content:JSON.stringify(data)}}]}
    :{candidates:[{content:{parts:[{text:JSON.stringify(data)}]}}]});
};
const {app,store,close}=createApp({database:join(directory,'forma.db'),transport:external,worker:false});
let server,base,cookie='';
before(async()=>{
  server=await new Promise(resolve=>{const result=app.listen(0,'127.0.0.1',()=>resolve(result));});
  base='http://127.0.0.1:'+server.address().port+'/api/v1';
});
after(async()=>{
  await new Promise(resolve=>server.close(resolve));
  close();
  await rm(directory,{recursive:true,force:true});
});
async function request(path,method='GET',body,jar=cookie){
  const response=await fetch(base+path,{method,headers:{...(jar?{Cookie:jar}:{}),...(body===undefined?{}:{'Content-Type':Buffer.isBuffer(body)?'application/octet-stream':'application/json'})},
    body:body===undefined?undefined:Buffer.isBuffer(body)?body:JSON.stringify(body)});
  const type=response.headers.get('content-type')??'';
  return {status:response.status, cookie:response.headers.get('set-cookie')?.split(';')[0],
    data:type.includes('application/json')?await response.json():Buffer.from(await response.arrayBuffer())};
}
let doc,person;
test('first launch creates the Atlas owner without an environment file',async()=>{
  assert.deepEqual((await request('/auth/setup')).data,{required:true});
  const created=await request('/auth/setup','POST',{email:'atlas@example.test',password:'atlas-test-password-2026'});
  assert.equal(created.status,201);
  cookie=created.cookie;
  assert.equal((await request('/me')).data.name,'Atlas');
  assert.equal((await request('/auth/setup','POST',{email:'another@example.test',password:'another-test-password'})).status,409);
  assert.equal((await request('/documents','GET',undefined,'')).status,401);
});
test('the Atlas starter supports PDF export and optimistic edits',async()=>{
  const starter=(await request('/templates')).data[0];
  assert.equal(starter.id,'atlas-reference');
  const result=await request('/documents','POST',{title:'Справка Atlas',category:'reference',mode:'canvas',layout:starter.layouts.ru});
  assert.equal(result.status,201,JSON.stringify(result.data));
  doc=result.data;
  const version=await request('/documents/'+doc.id,'PATCH',{...doc,title:'Справка Atlas 2'});
  assert.equal(version.status,200,JSON.stringify(version.data));
  const conflict=await request('/documents/'+doc.id,'PATCH',doc);
  assert.equal(conflict.status,409);
  assert.equal(conflict.data.details.version,version.data.version);
  doc=version.data;
  const pdf=await request('/documents/'+doc.id+'/pdf');
  assert.equal(pdf.status,200,JSON.stringify(pdf.data));
  assert.equal(pdf.data.subarray(0,4).toString(),'%PDF');
});
test('canvas exports a physically sized PNG at 300 DPI',async()=>{
  const png=await request('/documents/'+doc.id+'/png');
  assert.equal(png.status,200,JSON.stringify(png.data));
  const image=await sharp(png.data).metadata();
  assert.equal(image.format,'png');
  assert.equal(image.density,300);
  assert.equal(image.width,2481);
  assert.equal(image.height,3508);
  assert.equal((await request('/documents/'+doc.id+'/png?page=2')).status,422);
  const canonical=JSON.parse(doc.content_json);
  assert.equal(canonical.schema_version,1);
  assert.equal(canonical.mode,'canvas');
  assert.ok(canonical.pages[0].nodes[0].style);
});

test('document PATCH can persist validated operations without losing metadata',async()=>{
  const created=await request('/documents','POST',{title:'Patch example',mode:'flow',
    rich:{type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'One'}]}]}});
  assert.equal(created.status,201);
  const path='/documents/'+created.data.id;
  const update=await request(path,'PATCH',{version:created.data.version,operations:[{
    op:'replace_flow_blocks',start:0,count:1,blocks:[{type:'paragraph',content:[{type:'text',text:'Two'}]}]
  }]});
  assert.equal(update.status,200,JSON.stringify(update.data));
  assert.equal(update.data.title,'Patch example');
  assert.equal(update.data.body,'Two');
  const rejected=await request(path,'PATCH',{version:update.data.version,operations:[{
    op:'replace_flow_blocks',start:5,count:1,blocks:[]
  }]});
  assert.equal(rejected.status,422);
  assert.equal((await request(path)).data.version,update.data.version);
});
test('NVIDIA settings and confirmation add a real person, without returning the key',async()=>{
  const key='this-is-a-synthetic-test-key';
  const settings=await request('/ai/settings','PUT',{provider:'nvidia',model:'nvidia/example',key});
  assert.equal(settings.status,200);
  assert.equal((await request('/ai/settings')).data.providers.nvidia.configured,true);
  assert.ok(!JSON.stringify(settings.data).includes(key));
  assert.ok(!store.get('SELECT token FROM nvidia_settings').token.includes(key));
  const plan=await request('/ai/chat','POST',{message:'Добавь Аиду',provider:'nvidia',language:'ru'});
  assert.equal(plan.status,200,JSON.stringify(plan.data));
  assert.equal((await request('/people')).data.length,0);
  const applied=await request('/ai/plans/'+plan.data.id+'/confirm','POST');
  assert.equal(applied.status,200);
  person=applied.data.person;
  assert.equal(person.full_name,'Аида');
  assert.equal((await request('/ai/plans/'+plan.data.id+'/confirm','POST')).data.person.id,person.id);
  const canvas=await request('/ai/editor','POST',{layout:JSON.parse(doc.layout),page:0,message:'Сделай фон голубым',provider:'nvidia'});
  assert.equal(canvas.status,200,JSON.stringify(canvas.data));
  assert.equal(canvas.data.layout.background,'#eef5ff');
});
test('flow AI returns structured edits without changing saved documents',async()=>{
  const rich={type:'doc',content:[
    {type:'heading',attrs:{level:1},content:[{type:'text',text:'Atlas',marks:[{type:'bold'}]}]},
    {type:'paragraph',content:[{type:'text',text:'Черновой текст'}]}
  ]};
  const result=await request('/ai/editor/text','POST',{rich,provider:'nvidia',message:'Измени второй блок'});
  assert.equal(result.status,200,JSON.stringify(result.data));
  assert.equal(result.data.changed,true);
  assert.deepEqual(result.data.rich.content[0],rich.content[0]);
  assert.equal(result.data.rich.content[1].content[0].text,'Только второй блок');
});
test('an existing encrypted Gemini key remains readable after migration',async()=>{
  const org=store.get('SELECT id FROM organizations').id,key=masterFile(store),iv=randomBytes(16),time=Buffer.alloc(8);
  time.writeBigUInt64BE(BigInt(Math.floor(Date.now()/1000)));
  const cipher=createCipheriv('aes-128-cbc',key.subarray(16),iv);
  const data=Buffer.concat([Buffer.from([128]),time,iv,cipher.update('legacy-synthetic-key'),cipher.final()]);
  const tag=createHmac('sha256',key.subarray(0,16)).update(data).digest();
  store.run('INSERT INTO gemini_settings VALUES(?,?,?)',org,Buffer.concat([data,tag]).toString('base64url'),'gemini-flash-latest');
  assert.equal((await request('/ai/settings')).data.providers.gemini.configured,true);
  const action=await request('/ai/chat','POST',{provider:'gemini',message:'Добавь Аиду'});
  assert.equal(action.status,200);
});
test('batch issuance and QR verification work',async()=>{
  const plan=await request('/batches/preview','POST',{groups:['Python'],document:{title:'Сертификат',body:'{{person.full_name}}'}});
  assert.equal(plan.data.count,1);
  assert.equal((await request('/batches','POST',{id:plan.data.id})).status,202);
  assert.ok(workOnce(store));assert.ok(workOnce(store));
  assert.equal((await request('/batches/'+plan.data.id)).data.counts.issued,1);
  const issued=(await request('/documents?archive=true')).data[0];
  assert.equal(issued.rendered,'Аида');
  const publicView=await request('/verify/'+issued.token,'GET',undefined,'');
  assert.equal(publicView.data.status,'issued');
  assert.equal(publicView.data.recipient,undefined);
  const exported=await request('/documents/'+issued.id+'/docx');
  assert.equal(exported.status,200);
  assert.ok(exported.data.subarray(0,2).equals(Buffer.from('PK')));
});
test('Atlas starter can be reviewed, approved, issued and verified',async()=>{
  const [starter]=(await request('/templates')).data;
  const settings=(await request('/organization')).data;
  const profile=await request('/organization','PUT',{...settings,director:'Директор Atlas'});
  assert.equal(profile.status,200,JSON.stringify(profile.data));
  const created=await request('/documents','POST',{
    title:starter.titles.ru,category:'reference',mode:'canvas',layout:starter.layouts.ru,person_id:person.id
  });
  assert.equal(created.status,201);
  const endpoint='/documents/'+created.data.id;
  const review=await request(endpoint+'/status','POST',{version:created.data.version,status:'review'});
  assert.equal(review.data.status,'review');
  const approved=await request(endpoint+'/status','POST',{version:review.data.version,status:'approved'});
  assert.equal(approved.data.status,'approved');
  const issued=await request(endpoint+'/issue','POST',{version:approved.data.version});
  assert.equal(issued.status,200,JSON.stringify(issued.data));
  assert.equal(issued.data.status,'issued');
  const layout=JSON.parse(issued.data.rendered_layout);
  assert.ok(layout.elements.some(node=>node.text.includes(person.full_name)));
  assert.ok(layout.elements.some(node=>node.kind==='qr'));
  assert.equal((await request(endpoint+'/qr')).status,200);
  const revisions=(await request(endpoint+'/versions')).data;
  assert.equal(revisions[0].reason,'issued');
  assert.equal((await request(endpoint+'/versions/'+revisions[0].version+'/pdf')).status,200);
});
test('CSV import and DOCX text import run on the JavaScript API',async()=>{
  const csv=Buffer.from('full_name,group_name\nИван,JavaScript\nИван,JavaScript');
  const inspected=await request('/people/import?format=csv&inspect=true','POST',csv);
  assert.deepEqual(inspected.data.sheets[0].columns,['full_name','group_name']);
  const plan=await request('/people/import?format=csv','POST',csv);
  assert.equal(plan.data.count,1);
  assert.equal((await request('/imports/'+plan.data.id+'/commit','POST')).data.imported,1);
  const issued=(await request('/documents?archive=true')).data.find(item=>item.mode==='flow'&&item.status==='issued');
  const word=await request('/documents/'+issued.id+'/docx');
  const imported=await request('/templates/import-docx','POST',word.data);
  assert.equal(imported.status,200,JSON.stringify(imported.data));
  assert.ok(imported.data.body.includes('Аида'));
});


test('OpenRouter is selected from Atlas environment settings and runs actions',async()=>{
  process.env.LLM_PROVIDER='openrouter';
  process.env.LLM_MODEL='openrouter/free';
  process.env.OPENROUTER_API_KEY='synthetic-openrouter-test';
  try {
    const status=await request('/ai/settings');
    assert.equal(status.data.default_provider,'openrouter');
    assert.deepEqual((await request('/ai/check','POST',{})).data,{ready:true,provider:'openrouter',model:'openrouter/free'});
    assert.deepEqual(status.data.providers.openrouter,{configured:true,model:'openrouter/free'});
    assert.ok(!JSON.stringify(status.data).includes(process.env.OPENROUTER_API_KEY));
    const result=await request('/ai/chat','POST',{message:'Добавь участника'});
    assert.equal(result.status,200,JSON.stringify(result.data));
    assert.equal(result.data.action,'add_person');
    assert.equal((await request('/ai/plans/'+result.data.id+'/confirm','POST')).status,200);
    const settings=await request('/ai/settings','PUT',{provider:'openrouter',model:'openrouter/free',key:'synthetic.second.router.key'});
    assert.equal(settings.status,200,JSON.stringify(settings.data));
  } finally {
    delete process.env.LLM_PROVIDER;
    delete process.env.LLM_MODEL;
    delete process.env.OPENROUTER_API_KEY;
  }
});

test('key punctuation passes local validation and provider errors remain distinct',async()=>{
  const accepted=await request('/ai/settings','PUT',{provider:'gemini',model:'gemini-flash-latest',key:'synthetic.dot.key'});
  assert.equal(accepted.status,200);
  const rejected=await request('/ai/settings','PUT',{provider:'gemini',model:'gemini-flash-latest',key:'rejected.test.key'});
  assert.equal(rejected.data.code,'ai_key_rejected');
  const invalidModel=await request('/ai/settings','PUT',{provider:'gemini',model:'bad/model',key:'synthetic.dot.key'});
  assert.equal(invalidModel.data.code,'ai_model_unavailable');
});

test('AI constructs an editable layout and creates a reusable template after confirmation',async()=>{
  process.env.OPENROUTER_API_KEY='synthetic-design-key';
  try {
    const preview=await request('/ai/chat','POST',{provider:'openrouter',output_mode:'template',message:'Создай шаблон справки'});
    assert.equal(preview.status,200,JSON.stringify(preview.data));
    assert.equal(preview.data.destination,'template');
    const layout=preview.data.document.layout;
    assert.ok(layout.elements.length>=3);
    assert.ok(layout.elements.every(element=>typeof element.id==='string'));
    const count=(await request('/templates')).data.length;
    const key='/ai/plans/'+preview.data.id+'/confirm';
    const result=await request(key,'POST');
    assert.equal(result.status,200,JSON.stringify(result.data));
    assert.equal(result.data.action,'create_template');
    assert.equal((await request(key,'POST')).data.template.id,result.data.template.id);
    assert.equal((await request('/templates')).data.length,count+1);
  } finally {delete process.env.OPENROUTER_API_KEY;}
});

test('shapes, opacity and hidden elements survive the saved document and PDF export',async()=>{
  const shape={id:crypto.randomUUID(),kind:'ellipse',x:20,y:20,width:60,height:40,color:'#334455',fill:'#aabbff',opacity:.5};
  const hidden={id:crypto.randomUUID(),kind:'text',x:1,y:1,width:10,height:2,text:'{{unavailable.placeholder}}',hidden:true};
  const saved=await request('/documents','POST',{title:'Фигуры',mode:'canvas',layout:{elements:[shape,hidden]}});
  assert.equal(saved.status,201,JSON.stringify(saved.data));
  const data=JSON.parse(saved.data.layout);
  assert.equal(data.elements[0].fill,shape.fill);
  assert.equal(data.elements[0].opacity,.5);
  const issued=await request('/documents/'+saved.data.id+'/issue','POST',{version:1});
  assert.equal(issued.status,200,JSON.stringify(issued.data));
  const pdf=await request('/documents/'+saved.data.id+'/pdf');
  assert.equal(pdf.status,200,JSON.stringify(pdf.data));
  assert.equal(pdf.data.subarray(0,4).toString(),'%PDF');
});

test('rich editor exports its formatting, tables and page breaks and preserves issued data',async()=>{
  const {PDFDocument}=await import('pdf-lib');
  const {default:JSZip}=await import('jszip');
  const paragraph=text=>({type:'paragraph',content:[{type:'text',text}]});
  const rich={type:'doc',attrs:{pageSize:'letter',orientation:'landscape',margin:'narrow'},content:[
    {type:'heading',attrs:{level:1,textAlign:'center'},content:[{type:'text',text:'Отчёт Atlas'}]},
    {type:'paragraph',content:[{type:'text',text:'{{person.',marks:[{type:'bold'}]},
      {type:'text',text:'full_name}}',marks:[{type:'italic'}]}]},
    {type:'table',content:[{type:'tableRow',content:[{type:'tableHeader',content:[paragraph('Задача')]},{type:'tableCell',content:[paragraph('Статус')]}]}]},
    {type:'pageBreak'},
    {type:'paragraph',content:[{type:'text',text:'Результат',marks:[{type:'underline'},{type:'textStyle',attrs:{color:'#224488',fontSize:'16pt'}}]}]},
  ]};
  const payload={title:'Структурированный документ',mode:'flow',person_id:person.id,rich};
  const count=(await request('/documents')).data.length;
  const preview=await request('/documents/preview','POST',payload);
  assert.equal(preview.status,200);
  const printed=await PDFDocument.load(preview.data);
  assert.equal(printed.getPageCount(),2);
  assert.deepEqual(printed.getPage(0).getSize(),{width:792,height:612});
  assert.equal((await request('/documents')).data.length,count);
  const saved=await request('/documents','POST',payload);
  assert.equal(saved.status,201);
  const issued=await request('/documents/'+saved.data.id+'/issue','POST',{version:1});
  assert.equal(issued.status,200,JSON.stringify(issued.data));
  assert.equal(JSON.parse(issued.data.rendered_rich).content[1].content[0].text,'Аида');
  const word=await request('/documents/'+saved.data.id+'/docx');
  assert.equal(word.status,200);
  const xml=await (await JSZip.loadAsync(word.data)).file('word/document.xml').async('text');
  for(const markup of ['<w:tbl','w:type="page"','w:val="center"','w:orient="landscape"','Аида','224488']) assert.ok(xml.includes(markup),markup);
  const invalid=await request('/documents','POST',{...payload,rich:{type:'doc',content:[{type:'image',attrs:{src:'https://example.test/external.png'}}]}});
  assert.equal(invalid.status,422);
});

test('PDF fits near-overflow text and balances continuation pages',async()=>{
  const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');
  async function print(count) {
    const content=Array.from({length:count},(_,index)=>({
      type:'paragraph',content:[{type:'text',text:'Пункт '+(index+1)}]
    }));
    const result=await request('/documents/preview','POST',{
      title:'Справка',language:'ru',mode:'flow',rich:{type:'doc',content}
    });
    assert.equal(result.status,200);
    const loading=getDocument({data:new Uint8Array(result.data)});
    try {
      const pdf=await loading.promise;
      return await Promise.all(Array.from({length:pdf.numPages},async(_,index)=>{
        const page=await pdf.getPage(index+1);
        return (await page.getTextContent()).items.map(item=>item.str).join('');
      }));
    } finally { await loading.destroy(); }
  }
  assert.equal((await print(36)).length,1);
  const pages=await print(46);
  assert.equal(pages.length,2);
  const counts=pages.map(text=>[...text.matchAll(/Пункт/g)].length);
  assert.equal(counts[0]+counts[1],46);
  assert.ok(Math.abs(counts[0]-counts[1])<=2,JSON.stringify(counts));
  assert.match(pages[1],/Продолжение документа.*2 \/ 2/);
});
