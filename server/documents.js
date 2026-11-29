import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Document as Word, HeadingLevel, Packer, Paragraph, PageBreak } from 'docx';
import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import QRCode from 'qrcode';
import { z } from 'zod';
import { readAsset } from './storage.js';
import { normalizeRich, replaceRich, richPageSettings, richPdf, richPlain, richWord } from './rich.js';
import { clean, fail, id, now, profile, scoped, token, root } from './core.js';

export const languages = ['ru','uz','en'];
export const categories = ['reference','contract','certificate','order','invoice','other','diploma','directive','decision','minutes','act','recommendation','letter','application','notification','policy','instruction','power_of_attorney','proposal','specification'];
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const size = z.number().min(1).max(600);
const text = z.string().max(4000);
const element = z.object({
  id:z.uuid(), kind:z.enum(['text','frame','line','signature','qr','image','table','logo','rectangle','ellipse']), text:text.default(''),
  x:z.number().min(0).max(600), y:z.number().min(0).max(600), width:size, height:size,
  size:z.number().min(6).max(96).default(14), align:z.enum(['L','C','R']).default('L'), color:color.default('#111111'),
  slot:z.enum(['logo','background','icon']).nullish(), fill:color.nullish(), opacity:z.number().min(.05).max(1).default(1),
  hidden:z.boolean().default(false), locked:z.boolean().default(false), asset_id:z.uuid().nullish(), bold:z.boolean().default(false),
  cells:z.array(z.array(z.string().max(800)).min(1).max(8)).min(1).max(15).nullish(), header:z.boolean().default(false),
}).refine(e => (e.kind === 'image') === Boolean(e.asset_id) && (e.kind === 'table') === Boolean(e.cells)
  && (!e.cells || e.cells.every(row => row.length === e.cells[0].length)));
const canvasPage = z.object({
  width:z.number().min(50).max(600).default(297), height:z.number().min(50).max(600).default(210),
  background:color.default('#ffffff'), elements:z.array(element).max(60).default([]),
});
export const Canvas = canvasPage.extend({pages:z.array(canvasPage).max(11).default([])}).refine(canvas =>
  [canvas,...canvas.pages].every(p => new Set(p.elements.map(e => e.id)).size === p.elements.length
    && p.elements.every(e => e.x+e.width <= p.width+0.00001 && e.y+e.height <= p.height+0.00001)));
const DocumentSchema = z.object({
  title:z.string().trim().min(1).max(180), body:z.string().max(30000).default(''),
  category:z.enum(categories).default('other'), mode:z.enum(['flow','canvas']).default('flow'), language:z.enum(languages).default('ru'),
  person_id:z.uuid().nullish(), formatted:z.coerce.boolean().default(false), layout:Canvas.nullish(),
});

export function parse(schema, body) {
  const result = schema.safeParse(body);
  if (!result.success) fail(422,'invalid_document_properties');
  return result.data;
}

export function documentData(store, org, input) {
  let layout = input.layout;
  if (typeof layout === 'string') {
    try { layout = JSON.parse(layout); } catch { fail(422,'invalid_document_properties'); }
  }
  const doc = parse(DocumentSchema, {...input,layout});
  if (doc.person_id) scoped(store,'people',doc.person_id,org);
  if (doc.mode==='flow' && input.rich) {
    doc.rich=normalizeRich(input.rich,asset=>scoped(store,'canvas_assets',asset,org));
    doc.body=richPlain(doc.rich);
  }
  if (doc.layout) {
    if (doc.mode !== 'canvas') fail(422,'invalid_document_properties');
    for (const page of [doc.layout,...doc.layout.pages]) {
      for (const item of page.elements) if (item.asset_id) scoped(store,'canvas_assets',item.asset_id,org);
    }
  }
  return doc;
}

function revision(store, doc) {
  store.run('INSERT INTO revisions VALUES(?,?,?,?)',doc.id,doc.version,JSON.stringify(doc),now());
  return doc;
}
const values = doc => [doc.title,doc.category,doc.language,doc.mode,doc.body,doc.person_id ?? null,
  doc.layout ? JSON.stringify(doc.layout) : null,Number(doc.formatted && doc.mode === 'flow'),doc.rich?JSON.stringify(doc.rich):null];

export function addDocument(store, org, input) {
  const doc = documentData(store,org,input);
  const key = id();
  store.run('INSERT INTO documents(id,org,title,category,language,mode,body,person_id,layout,formatted,rich,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
    key,org,...values(doc),now());
  return revision(store,scoped(store,'documents',key,org));
}

export function updateDocument(store, org, key, input) {
  const row = scoped(store,'documents',key,org);
  if (input.version !== row.version || row.status !== 'draft') {
    throw Object.assign(Error('version_conflict_or_locked'), {status:409, code:'version_conflict_or_locked', details:{version:row.version}});
  }
  const data = documentData(store,org,input);
  store.run('UPDATE documents SET title=?,category=?,language=?,mode=?,body=?,person_id=?,layout=?,formatted=?,rich=?,version=version+1 WHERE id=?',
    ...values(data),key);
  return revision(store,scoped(store,'documents',key,org));
}

const variables = /\{\{\s*([\w.]+)\s*\}\}/g;
export function issueDocument(store, user, key, version, parameters = {}, snapshot = null) {
  const doc = scoped(store,'documents',key,user.org);
  if (doc.status === 'issued' && doc.version === version + 1) return doc;
  if (doc.status !== 'draft' || doc.version !== version) fail(409,'version_conflict_or_locked');
  const org = profile(store,user);
  const local = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tashkent',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const seq = store.get('UPDATE organizations SET sequence=sequence+1 WHERE id=? RETURNING sequence',user.org).sequence;
  const number = (org.number_prefix ? org.number_prefix+'-' : '')+local.slice(0,4)+'-'+String(seq).padStart(6,'0');
  const person = snapshot ?? (doc.person_id ? scoped(store,'people',doc.person_id,user.org) : null);
  const context = {'document.number':number,'document.date':parameters['document.date']||local,'contract.amount':parameters['contract.amount'],
    'person.full_name':person?.full_name,'person.group':person?.group_name,'company.name':org.name,'company.director':org.director,
    'company.address':org.address,'company.contacts':org.contacts};
  const replace = value => String(value).replace(variables, (_, name) => {
    if (!context[name]) fail(422,'unfilled_variable');
    return String(context[name]).replace(/[\r\n]/g,' ');
  });
  const layout = doc.layout ? JSON.parse(doc.layout) : null;
  if (layout) for (const page of [layout,...(layout.pages ?? [])]) for (const item of page.elements) {
    if (item.hidden) continue;
    item.text = replace(item.text);
    if (item.cells) item.cells = item.cells.map(row => row.map(replace));
  }
  const rich=doc.rich?replaceRich(normalizeRich(doc.rich),replace):null;
  store.run(`UPDATE documents SET status='issued',number=?,issued=?,token=?,rendered=?,rendered_layout=?,rendered_rich=?,
    recipient=?,issuer=?,version=version+1 WHERE id=?`,number,now(),token(),rich?richPlain(rich):replace(doc.body),
    layout?JSON.stringify(layout):null,rich?JSON.stringify(rich):null,person?.full_name??'',org.name,key);
  return revision(store,scoped(store,'documents',key,user.org));
}

export function revokeDocument(store,user,key) {
  const doc = scoped(store,'documents',key,user.org);
  if (doc.status === 'revoked') return doc;
  if (doc.status !== 'issued') fail(409,'not_issued');
  store.run("UPDATE documents SET status='revoked',version=version+1 WHERE id=?",key);
  return revision(store,scoped(store,'documents',key,user.org));
}

const mm = 72 / 25.4;
const colors = hex => {
  const channels = hex.slice(1).match(/../g).map(value => parseInt(value,16)/255);
  return rgb(...channels);
};
const fonts = Promise.all(['DejaVuSans.ttf','DejaVuSans-Bold.ttf','DejaVuSans-Oblique.ttf','DejaVuSans-BoldOblique.ttf'].map(name=>readFile(join(root,'server/fonts',name))));

function lines(value,font,size,width) {
  return String(value ?? '').replace(/\r/g,'').split('\n').flatMap(paragraph => {
    const output=[]; let line='';
    for (const word of paragraph.split(/ +/)) {
      const candidate=line ? line+' '+word : word;
      if (line && font.widthOfTextAtSize(candidate,size)>width) { output.push(line); line=word; }
      else line=candidate;
      while (line.length>1 && font.widthOfTextAtSize(line,size)>width) {
        const letters=Array.from(line);
        let end=1;
        while (end<letters.length && font.widthOfTextAtSize(letters.slice(0,end+1).join(''),size)<=width) end++;
        output.push(letters.slice(0,end).join('')); line=letters.slice(end).join('');
      }
    }
    output.push(line);
    return output;
  });
}

export async function pdfBytes(store,doc,baseUrl) {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const [normal,bold,italic,boldItalic]=await Promise.all((await fonts).map(font=>pdf.embedFont(font,{subset:true})));
  const qr=doc.token ? await pdf.embedPng(await QRCode.toBuffer(`${baseUrl}/verify.html?t=${doc.token}`)) : null;
  const layout = doc.layout ? parse(Canvas,JSON.parse(doc.rendered_layout??doc.layout)) : null;
  if (layout) {
    for (const model of [layout,...layout.pages]) {
      const page=pdf.addPage([model.width*mm,model.height*mm]);
      page.drawRectangle({x:0,y:0,width:page.getWidth(),height:page.getHeight(),color:colors(model.background)});
      for (const item of model.elements) {
        if (item.hidden) continue;
        const x=item.x*mm,top=page.getHeight()-item.y*mm,w=item.width*mm,h=item.height*mm,y=top-h;
        const color=colors(item.color), font=item.bold?bold:normal;
        if (item.kind==='image') {
          const asset=scoped(store,'canvas_assets',item.asset_id,doc.org);
          const image=await pdf.embedPng(await readAsset(asset));
          const ratio=Math.min(w/image.width,h/image.height);
          page.drawImage(image,{x:x+(w-image.width*ratio)/2,y:y+(h-image.height*ratio)/2,width:image.width*ratio,height:image.height*ratio,opacity:item.opacity});
          continue;
        }
        if (item.kind==='qr') { if (qr) page.drawImage(qr,{x,y:top-Math.min(w,h),width:Math.min(w,h),height:Math.min(w,h)}); continue; }
        if (['frame','rectangle','ellipse'].includes(item.kind)) {
          const style={borderColor:color,borderWidth:.7,opacity:item.opacity,borderOpacity:item.opacity,
            ...(item.fill?{color:colors(item.fill)}:{})};
          if (item.kind==='ellipse') page.drawEllipse({x:x+w/2,y:y+h/2,xScale:w/2,yScale:h/2,...style});
          else page.drawRectangle({x,y,width:w,height:h,...style});
          continue;
        }
        if (['line','signature'].includes(item.kind)) page.drawLine({start:{x,y},end:{x:x+w,y},color,thickness:.7,opacity:item.opacity});
        if (item.kind==='line') continue;
        const draw=(value,left,upper,width,height,pad) => {
          const step=item.size*1.27;
          const rows=lines(value,font,item.size,Math.max(1,width-pad*2));
          if (rows.length*step>height+0.1 && value) fail(422,'layout_overflow');
          rows.forEach((row,index)=>{
            const tw=font.widthOfTextAtSize(row,item.size);
            const dx=item.align==='C'?(width-tw)/2:item.align==='R'?width-tw-pad:pad;
            page.drawText(row,{x:left+dx,y:upper-item.size-index*step,font,size:item.size,color,opacity:item.opacity});
          });
        };
        if (item.kind==='table') {
          const ch=h/item.cells.length,cw=w/item.cells[0].length;
          item.cells.forEach((row,r)=>row.forEach((value,c)=>{
            page.drawRectangle({x:x+c*cw,y:top-(r+1)*ch,width:cw,height:ch,borderColor:color,borderWidth:.5,
              ...(item.header && !r ? {color:rgb(.92,.92,.92)} : {})});
            draw(value,x+c*cw,top-r*ch-2,cw,ch-3,3);
          }));
        } else draw(item.kind==='logo'?'Atlas':item.text,x,top,w,h,2);
      }
    }
  } else if (doc.rich) {
    const layout=await richPdf(pdf,store,doc.org,normalizeRich(doc.rendered_rich??doc.rich),{normal,bold,italic,boldItalic});
    if (qr) {
      if(layout.current().y<128) layout.add();
      const {page,y}=layout.current();
      page.drawText(doc.number,{x:layout.margin,y:y-13,font:normal,size:10});
      page.drawImage(qr,{x:layout.margin,y:y-78,width:60,height:60});
    }
  } else {
    let p,y;
    const add=()=>{p=pdf.addPage([595.28,841.89]);y=785;};
    const draw=(value,font,size,x=58)=>{
      for (const row of lines(value,font,size,535-x)) {
        if (y<55) add();
        p.drawText(row,{x,y,font,size}); y-=size*1.45;
      }
    };
    add(); draw(doc.title,bold,24); y-=10;
    for (const line of (doc.rendered??doc.body).split('\n')) {
      if (doc.formatted && line.trim()==='[[page]]') {add();continue;}
      if (doc.formatted && line.startsWith('# ')) draw(line.slice(2),bold,18);
      else if (doc.formatted && line.startsWith('## ')) draw(line.slice(3),bold,15);
      else if (doc.formatted && line.startsWith('- ')) draw('• '+line.slice(2),normal,11,65);
      else draw(line,normal,11);
    }
    if (qr) {
      if (y<135) add();
      draw(doc.number,normal,10); p.drawImage(qr,{x:58,y:y-62,width:60,height:60});
    }
  }
  return Buffer.from(await pdf.save());
}

export async function wordBytes(doc,store) {
  if (doc.mode !== 'flow') fail(422,'unsupported_format');
  if (doc.rich) {
    const model=normalizeRich(doc.rendered_rich??doc.rich);
    const children=await richWord(store,doc.org,model);
    if (doc.number) children.push(new Paragraph(doc.number));
    const {width,height,margin}=richPageSettings(model.attrs),twips=Math.round(margin*20);
    return Packer.toBuffer(new Word({sections:[{children,properties:{page:{
      size:{width:Math.round(Math.min(width,height)*20),height:Math.round(Math.max(width,height)*20),
        orientation:width>height?'landscape':'portrait'},
      margin:{top:twips,right:twips,bottom:twips,left:twips},
    }}}]}));
  }
  const children=[new Paragraph({text:doc.title,heading:HeadingLevel.TITLE})];
  for (const line of (doc.rendered??doc.body).split('\n')) {
    if (doc.formatted && line.trim()==='[[page]]') children.push(new Paragraph({children:[new PageBreak()]}));
    else if (doc.formatted && line.startsWith('# ')) children.push(new Paragraph({text:line.slice(2),heading:HeadingLevel.HEADING_1}));
    else if (doc.formatted && line.startsWith('## ')) children.push(new Paragraph({text:line.slice(3),heading:HeadingLevel.HEADING_2}));
    else children.push(new Paragraph({text:line}));
  }
  if (doc.number) children.push(new Paragraph(doc.number));
  return Packer.toBuffer(new Word({sections:[{children}]}));
}
