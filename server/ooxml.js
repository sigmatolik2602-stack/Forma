import { posix } from 'node:path';
import JSZip from 'jszip';
import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import { fail } from './core.js';

const packageNamespace='http://schemas.openxmlformats.org/package/2006/relationships';
const relationPrefix='http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
const relations=new Set(['officeDocument','header','footer','theme','styles','fontTable','numbering','settings','footnotes','endnotes','image']);
const blocked=new Set(['altChunk','object','control','pict','fldSimple','fldChar','instrText','updateFields','attachedTemplate','mailMerge','dataSource','saveThroughXslt','OLEObject','script','iframe','externalData']);
const xml=new XMLSerializer();
const children=node=>Array.from(node.childNodes).filter(child=>child.nodeType===1);

export async function safeDocx(data) {
  let source;
  try {source=await JSZip.loadAsync(data);} catch {fail(422,'invalid_file');}
  const entries=Object.values(source.files).filter(file=>!file.dir);
  if (entries.length>400||entries.reduce((total,file)=>total+(file._data?.uncompressedSize??0),0)>32_000_000) fail(413,'file_too_large');
  const target=new JSZip();
  const parser=new DOMParser({onError(level){if(level!=='warning') fail(422,'invalid_file');}});
  for (const file of entries) {
    const name=file.name;
    if (/^word\/media\/[\w.-]+\.(?:png|jpe?g|gif|bmp)$/i.test(name)) {
      target.file(name,await file.async('nodebuffer'));continue;
    }
    const isRelationship=name==='_rels/.rels'||/^word\/_rels\/[\w.-]+\.xml\.rels$/.test(name);
    if (!isRelationship&&name!=='[Content_Types].xml'&&!/^word\/(?:theme\/)?[\w.-]+\.xml$/.test(name)) continue;
    const value=await file.async('string');
    if (/<!DOCTYPE|<!ENTITY/i.test(value)) fail(422,'invalid_file');
    const document=parser.parseFromString(value,'application/xml');
    const root=document.documentElement;
    if (isRelationship) {
      const parent=name.startsWith('word/')?'word':'';
      for (const node of children(root)) {
        const path=node.getAttribute('Target')??'',type=node.getAttribute('Type')??'',mode=node.getAttribute('TargetMode');
        const resolved=posix.normalize(path.startsWith('/')?path.slice(1):posix.join(parent,path));
        if (node.namespaceURI!==packageNamespace || node.localName!=='Relationship'
          || (mode&&mode!=='Internal') || !type.startsWith(relationPrefix) || !relations.has(type.slice(relationPrefix.length))
          || !/^word\/[\w./-]+$/.test(resolved)||path.startsWith('//')) root.removeChild(node);
        else node.setAttribute('Target',posix.relative(parent||'.',resolved));
      }
    } else if (name==='[Content_Types].xml') {
      for(const node of children(root)) if (/macroenabled|vba|oleobject/i.test(node.getAttribute('ContentType')??'')) root.removeChild(node);
    } else {
      const queue=[root];
      while (queue.length) {
        const node=queue.pop();
        for (const attribute of Array.from(node.attributes)) if (['base','href','src'].includes(attribute.localName)) node.removeAttributeNode(attribute);
        for(const child of children(node)) {
          if(blocked.has(child.localName)) node.removeChild(child);
          else queue.push(child);
        }
      }
    }
    target.file(name,xml.serializeToString(document));
  }
  if (!target.file('word/document.xml')) fail(422,'invalid_file');
  return target.generateAsync({type:'nodebuffer',compression:'DEFLATE'});
}
