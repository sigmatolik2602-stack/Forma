import { documentData, languages } from './documents.js';
import { fail, id, now, profile, scoped } from './core.js';

const reference = {
  ru:['Справка','о прохождении производственной практики','Настоящая справка выдана','ФИО получателя','Укажите период практики, должность и выполненные задачи.','Руководитель','Подпись руководителя'],
  en:['Certificate','of practical training','This certificate is issued to','Recipient’s full name','Enter the training dates, position and responsibilities.','Director','Director’s signature'],
  uz:['Ma’lumotnoma','ishlab chiqarish amaliyoti haqida','Ushbu ma’lumotnoma berildi','Qabul qiluvchining F.I.Sh.','Amaliyot muddati, lavozimi va vazifalarni yozing.','Rahbar','Rahbar imzosi'],
};
export const systemTemplates = [
  {id:'atlas-reference',category:'reference',mode:'canvas',titles:Object.fromEntries(languages.map(l=>[l,reference[l][0]+' · Atlas'])),bodies:{ru:'',uz:'',en:''}},
  {id:'certificate',category:'certificate',mode:'canvas',titles:{ru:'Сертификат',uz:'Sertifikat',en:'Certificate'},bodies:{ru:'Выдан {{person.full_name}}',uz:'{{person.full_name}}ga berildi',en:'Awarded to {{person.full_name}}'}},
  {id:'letter',category:'other',mode:'flow',titles:{ru:'Фирменный бланк',uz:'Firma blankasi',en:'Letterhead'},bodies:Object.fromEntries(languages.map(l=>[l,'{{company.name}}\n{{document.date}} · {{document.number}}']))},
];

function referenceLayout(language,logo) {
  const [title,subtitle,issued,recipient,details,director,signature]=reference[language];
  const el=(kind,x,y,width,height,extras={})=>({id:id(),kind,x,y,width,height,text:'',size:14,align:'L',color:'#111111',...extras});
  return {width:210,height:297,background:'#ffffff',pages:[],elements:[
    el('frame',15,8,180,281),
    el(logo?'image':'text',21,18,68,16,{slot:'logo',text:logo?'':'Atlas',asset_id:logo??null,size:25,bold:true}),
    el('text',135,21,54,13,{text:'№ {{document.number}}\n{{document.date}}',size:8,align:'R'}),
    el('line',21,36,168,2,{color:'#bbbbbb'}),
    el('text',21,47,168,15,{text:title.toUpperCase(),size:24,align:'C',bold:true}),
    el('text',21,63,168,11,{text:subtitle,size:12,align:'C'}),
    el('text',21,77,168,10,{text:issued,size:11}),
    el('text',21,89,168,15,{text:recipient,size:14,bold:true}),
    el('text',21,107,168,105,{text:details,size:11}),
    el('line',21,215,168,1,{color:'#bbbbbb'}),
    el('text',21,222,89,14,{text:director,size:11,bold:true}),
    el('signature',122,228,66,9,{text:signature,size:8}),
    el('line',21,265,168,2,{color:'#bbbbbb'}),
  ]};
}

export function builtIn(store,user,key,language) {
  const t=systemTemplates.find(row=>row.id===key);
  if (!t) return null;
  if (!languages.includes(language)) fail(422,'invalid_document_properties');
  return {title:t.titles[language],body:t.bodies[language],mode:t.mode,category:t.category,language,
    ...(key==='atlas-reference'?{layout:referenceLayout(language,profile(store,user).logo)}:{})};
}

export function listTemplates(store,user,favoritesOnly=false) {
  const ids=new Set(store.all('SELECT template_id FROM template_favorites WHERE user_id=?',user.id).map(row=>row.template_id));
  const custom=store.all('SELECT * FROM templates WHERE org=? ORDER BY created DESC LIMIT 100',user.org).map(row=>{
    const doc=JSON.parse(row.payload);
    return {id:row.id,category:doc.category,mode:doc.mode,titles:Object.fromEntries(languages.map(l=>[l,doc.title])),
      bodies:Object.fromEntries(languages.map(l=>[l,doc.body])),layout:doc.layout,rich:doc.rich,formatted:doc.formatted,language:doc.language,
      version:row.version,status:row.status};
  });
  return [...systemTemplates.map(t=>t.id==='atlas-reference'
    ? {...t,layouts:Object.fromEntries(languages.map(l=>[l,referenceLayout(l,profile(store,user).logo)]))}:t),...custom]
    .filter(item=>!favoritesOnly||ids.has(item.id)).map(item=>({...item,favorite:ids.has(item.id)}));
}

export function saveTemplate(store,user,input,key=null,approve=false) {
  const old=key?scoped(store,'templates',key,user.org):null;
  if (old && (old.status!=='draft'||old.version!==input.version)) fail(409,'version_conflict_or_locked');
  const doc=approve?JSON.parse(old.payload):documentData(store,user.org,{...input,person_id:null});
  const version=old?old.version+1:1,status=approve?'approved':'draft',payload=JSON.stringify(doc),templateId=key??id();
  if (old) store.run('UPDATE templates SET payload=?,version=?,status=? WHERE id=?',payload,version,status,key);
  else store.run('INSERT INTO templates(id,org,payload,created,version,status) VALUES(?,?,?,?,?,?)',templateId,user.org,payload,now(),version,status);
  store.run('INSERT INTO template_revisions VALUES(?,?,?,?,?,?)',templateId,version,payload,status,now(),user.id);
  return {...doc,id:templateId,version,status};
}
