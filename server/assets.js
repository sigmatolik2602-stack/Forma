import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import mammoth from 'mammoth';
import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';
import { safeDocx } from './ooxml.js';
import { discardAsset, objectStorageEnabled, putAsset, readAsset } from './storage.js';
import { id, now, scoped, fail, member } from './core.js';

const execute=promisify(execFile);
export async function storeAsset(store,user,source,format='image') {
  if (!Buffer.isBuffer(source)||!source.length||source.length>5_000_000) fail(422,'invalid_image');
  if (format==='svg') {
    const text=source.toString('utf8');
    if (/<\s*(?:script|image|foreignObject|style|use|!DOCTYPE|!ENTITY)\b|\b(?:href|src)\s*=|url\s*\(/i.test(text)) fail(422,'invalid_image');
  }
  let image;
  try {
    const pipeline=sharp(source,{limitInputPixels:8_000_000});
    const info=await pipeline.metadata();
    if (!(format==='svg'?info.format==='svg':['png','jpeg'].includes(info.format))) fail(422,'invalid_image');
    image=await pipeline.rotate().resize({width:1850,height:1850,fit:'inside',withoutEnlargement:true}).png().toBuffer({resolveWithObject:true});
  } catch {fail(422,'invalid_image');}
  const key=id(),objectKey=objectStorageEnabled()?`organizations/${user.org}/assets/${key}`:null;
  if (objectKey) await putAsset(objectKey,image.data);
  try {store.tx(()=>{
    const used=store.get('SELECT coalesce(sum(coalesce(object_bytes,length(data))),0) AS bytes FROM canvas_assets WHERE org=?',user.org).bytes;
    if (used+image.data.length>100_000_000) fail(409,'asset_quota_exceeded');
    store.run('INSERT INTO canvas_assets(id,org,data,created,object_key,object_bytes) VALUES(?,?,?,?,?,?)',key,user.org,objectKey?Buffer.alloc(0):image.data,now(),objectKey,image.data.length);
  });} catch(error) {if(objectKey) await discardAsset(objectKey);throw error;}
  return {id:key,width:image.info.width,height:image.info.height};
}

export async function rasterPage(pdf, number) {
  const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');
  const loading=getDocument({data:new Uint8Array(pdf),verbosity:0,useSystemFonts:false,isEvalSupported:false});
  try {
    const document=await loading.promise;
    const page=await document.getPage(number);
    const scale=300/72, viewport=page.getViewport({scale});
    const {canvas}=document.canvasFactory.create(Math.ceil(viewport.width),Math.ceil(viewport.height));
    await page.render({canvas,viewport}).promise;
    return await sharp(canvas.toBuffer('image/png')).withMetadata({density:300}).png().toBuffer();
  } catch { fail(422,'layout_import_failed'); }
  finally {await loading.destroy();}
}

async function layoutFiles(data,format,limit=12) {
  if (!Buffer.isBuffer(data)||data.length>8_000_000) fail(422,'invalid_file');
  const directory=await mkdtemp(join(tmpdir(),'forma-layout-'));
  try {
    let pdf=data;
    if (format==='docx'||format==='html') {
      if (format==='html') {
        const html=data.toString('utf8');
        if (/<\s*(?:script|iframe|object|embed|link|base|svg)\b|(?:href|src)\s*=|url\s*\(|@import/i.test(html)) fail(422,'layout_import_failed');
      }
      const source=join(directory,'input.'+format);
      await writeFile(source,format==='docx'?await safeDocx(data):data);
      await execute('soffice',['-env:UserInstallation=file://'+join(directory,'profile'),'--headless','--convert-to','pdf','--outdir',directory,source],{timeout:20000});
      pdf=await readFile(join(directory,'input.pdf'));
    } else if (format!=='pdf') fail(422,'invalid_file');
    const model=await PDFDocument.load(pdf,{ignoreEncryption:false});
    const sourcePages=model.getPages();
    if (!sourcePages.length||(limit!==1&&sourcePages.length>limit)) fail(422,'layout_import_failed');
    const input=join(directory,'layout.pdf');
    await writeFile(input,pdf);
    await execute('pdftoppm',['-f','1','-l',String(Math.min(limit,sourcePages.length)),'-scale-to','1750','-png',input,join(directory,'page')],{timeout:25000});
    const images=(await readdir(directory)).filter(name=>/^page-\d+\.png$/.test(name)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
    return await Promise.all(images.map(async(name,index)=>({image:await readFile(join(directory,name)),
      width:sourcePages[index].getWidth()*25.4/72,height:sourcePages[index].getHeight()*25.4/72})));
  } catch(error) {
    if (error.status) throw error;
    if (error.code==='ENOENT') fail(503,'layout_converter_unavailable');
    fail(422,'layout_import_failed');
  } finally {await rm(directory,{recursive:true,force:true});}
}

function htmlText(html) {
  return html.replace(/<(script|style|iframe|object|svg)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'')
    .replace(/<\/?(?:div|p|h[1-6]|li|br|tr)\b[^>]*>/gi,'\n').replace(/<[^>]*>/g,'')
    .replace(/&(?:amp|lt|gt|quot|nbsp);/g, entity=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&nbsp;':' '})[entity])
    .split('\n').map(line=>line.trim()).filter(Boolean).join('\n\n');
}

export function assetRoutes(api,store) {
  api.post('/assets',async(req,res)=>{
    const user=member(store,req,'edit'),format=req.query.format??'image';
    const data=format==='pdf'?(await layoutFiles(req.body,'pdf',1))[0]?.image:req.body;
    res.status(201).json(await storeAsset(store,user,data,format==='pdf'?'image':format));
  });
  api.get('/assets/:id',async(req,res)=>{
    const item=scoped(store,'canvas_assets',req.params.id,member(store,req).org);
    res.type('png').send(await readAsset(item));
  });
  api.post('/assets/import-layout',async(req,res)=>{
    const user=member(store,req,'edit'),files=await layoutFiles(req.body,req.query.format);
    const pages=[];
    for (const file of files) {
      const asset=await storeAsset(store,user,file.image);
      const width=Math.min(600,file.width),height=Math.min(600,file.height);
      pages.push({width,height,background:'#ffffff',elements:[{id:id(),kind:'image',asset_id:asset.id,slot:'background',x:0,y:0,width,height,text:'',size:14,align:'L',color:'#111111'}]});
    }
    if (!pages.length) fail(422,'layout_import_failed');
    res.json({layout:{...pages[0],pages:pages.slice(1)},page_count:pages.length});
  });
  for (const format of ['html','docx']) api.post('/templates/import-'+format,async(req,res)=>{
    member(store,req,'edit');
    if (!Buffer.isBuffer(req.body)||req.body.length>4_000_000) fail(422,'invalid_file');
    let body;
    try {body=(format==='docx'?(await mammoth.extractRawText({buffer:await safeDocx(req.body)})).value:htmlText(req.body.toString('utf8'))).trim();} catch {fail(422,'invalid_file');}
    if (!body||body.length>30000) fail(422,'invalid_file');
    const [title]=body.split('\n');
    res.json({title:title.slice(0,180),body});
  });
  return (user,data)=>storeAsset(store,user,data);
}
