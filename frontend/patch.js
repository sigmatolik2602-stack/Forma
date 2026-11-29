import { z } from 'zod';
import { normalizeRich } from './rich-model.js';

const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const size = z.number().min(1).max(600);
const text = z.string().max(4000);
const element = z.object({
  id:z.uuid(), kind:z.enum(['text','frame','line','signature','qr','image','table','logo','rectangle','ellipse','heading','variable_text','stamp']), text:text.default(''),
  x:z.number().min(0).max(600), y:z.number().min(0).max(600), width:size, height:size,
  size:z.number().min(6).max(96).default(14), align:z.enum(['L','C','R']).default('L'), color:color.default('#111111'),
  name:z.string().max(100).optional(), rotation:z.number().min(0).max(360).default(0), mark_asset_id:z.uuid().nullish(), frame_style:z.enum(['single','double']).optional(), slot:z.enum(['logo','background','icon']).nullish(), fill:color.nullish(), opacity:z.number().min(0).max(1).default(1),
  hidden:z.boolean().default(false), locked:z.boolean().default(false), asset_id:z.uuid().nullish(), bold:z.boolean().default(false),
  cells:z.array(z.array(z.string().max(800)).min(1).max(8)).min(1).max(15).nullish(), header:z.boolean().default(false),
}).refine(e => (e.kind === 'image') === Boolean(e.asset_id) && (e.kind === 'table') === Boolean(e.cells)
  && (!e.mark_asset_id || ['stamp','signature'].includes(e.kind)) && (!e.cells || e.cells.every(row => row.length === e.cells[0].length)));
const canvasPage = z.object({
  width:z.number().min(50).max(600).default(297), height:z.number().min(50).max(600).default(210),
  background:color.default('#ffffff'), elements:z.array(element).max(60).default([]),
});
export const Canvas = canvasPage.extend({pages:z.array(canvasPage).max(11).default([])}).refine(canvas =>
  [canvas,...canvas.pages].every(p => new Set(p.elements.map(e => e.id)).size === p.elements.length
    && p.elements.every(e => e.x+e.width <= p.width+0.00001 && e.y+e.height <= p.height+0.00001)));

const copy = structuredClone;
const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b);
const styleFields = ['size','align','color','fill','opacity','bold','header','frame_style'];
const splitStyle = ({style={},...node}) => {
  const styleEntries=Object.entries(node).filter(([key])=>styleFields.includes(key));
  for (const [key,value] of styleEntries) {
    style={...style,[key]:value};
    delete node[key];
  }
  return {...node,style};
};
const page = ({elements,pages,...settings}) => ({...settings,nodes:elements.map(splitStyle)});
const legacyPage = ({nodes,...settings}) => ({...settings,elements:nodes.map(({style,...node})=>({...node,...style}))});

function definitions(model) {
  const keys=new Set();
  const text = value => {
    for (const match of (value??'').matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)) keys.add(match[1]);
  };
  function block(node) {
    if (node.type==='variable') keys.add(node.attrs.key);
    else if (node.type==='text') text(node.text);
    else node.content?.forEach(block);
  }
  if (model.mode==='canvas') {
    for (const sheet of model.pages) for (const node of sheet.nodes) {
      text(node.text);
      node.cells?.forEach(row=>row.forEach(text));
    }
  } else model.flow_content.content.forEach(block);
  return [...keys].sort().map(key=>({key,type:'string',required:true}));
}

export function canonical(mode, value) {
  const document=mode==='flow' ?
    {schema_version:1,mode,page:value.attrs??{},pages:[],flow_content:{type:'doc',content:value.content??[]}}
    : {schema_version:1,mode,page:{width_mm:value.width,height_mm:value.height},
      pages:[value,...(value.pages??[])].map(page),flow_content:null};
  return {...document,variables_schema:definitions(document)};
}

export function legacy(model) {
  if (model.mode === 'flow') return {...model.flow_content,attrs:model.page};
  const [first,...pages] = model.pages.map(legacyPage);
  return {...first,pages};
}

export function validate(model) {
  if (model?.schema_version!==1 || !model.page || !Array.isArray(model.variables_schema) ||
      model.variables_schema.length>1000 || model.variables_schema.some(item=>typeof item?.key!=='string' ||
        !/^[A-Za-z0-9_][\w.]{0,119}$/.test(item.key) || item.type!=='string' || typeof item.required!=='boolean')) throw Error('invalid_document_properties');
  if (model.mode==='flow' && Array.isArray(model.pages) && !model.pages.length) {
    normalizeRich(legacy(model));
    if (!Array.isArray(model.flow_content?.content)) throw Error('invalid_document_properties');
    return model;
  }
  if (model.mode!=='canvas' || !Array.isArray(model.pages) || !model.pages.length || !Canvas.safeParse(legacy(model)).success) {
    throw Error('invalid_document_properties');
  }
  return model;
}

export function apply(document, operations) {
  let next = copy(document);
  for (const operation of operations) {
    const {op} = operation;
    if (op==='replace_full_document') { next=copy(operation.document); continue; }
    if (op==='replace_flow_blocks' && next.mode==='flow') {
      const blocks=next.flow_content.content;
      const {start,count}=operation;
      if (!Number.isInteger(start) || !Number.isInteger(count) || start<0 || count<0 || start+count>blocks.length) throw Error('invalid_document_properties');
      blocks.splice(start,count,...copy(operation.blocks));
      continue;
    }
    if (op==='set_page' && next.mode==='flow') { next.page=copy(operation.settings); continue; }
    const sheet = next.pages[operation.page??0];
    if (!sheet) throw Error('invalid_document_properties');
    const nodes=sheet.nodes;
    const index = nodes.findIndex(node=>node.id===operation.node_id);
    if (op==='set_page') {
      if (operation.replace) next.pages[operation.page??0]={...copy(operation.settings),nodes};
      else Object.assign(sheet,copy(operation.settings),{nodes});
    }
    else if (op==='add_node') nodes.push(splitStyle(copy(operation.node)));
    else if (index<0) throw Error('invalid_document_properties');
    else if (op==='delete_node') nodes.splice(index,1);
    else if (op==='update_node') {
      const {style,...changes}=splitStyle(copy(operation.patch));
      const previous=operation.replace?{}:nodes[index];
      nodes[index]={...previous,...changes,id:operation.node_id,style:{...previous.style,...style}};
    }
    else if (op==='reorder_node' && Number.isInteger(operation.z_index) && operation.z_index>=0 && operation.z_index<nodes.length) {
      nodes.splice(operation.z_index,0,nodes.splice(index,1)[0]);
    } else throw Error('invalid_document_properties');
  }
  if (next.mode==='canvas' && next.pages.length) next.page={width_mm:next.pages[0].width,height_mm:next.pages[0].height};
  validate(next);
  next.variables_schema=definitions(next);
  return validate(next);
}

export function diff(before, after) {
  if (before.mode!==after.mode || before.pages.length!==after.pages.length) {
    return [{op:'replace_full_document',document:after}];
  }
  if (after.mode==='flow') {
    const changes=[];
    if (!equal(before.page,after.page)) changes.push({op:'set_page',settings:after.page});
    const old=before.flow_content.content, blocks=after.flow_content.content;
    if (!equal(old,blocks)) changes.push({op:'replace_flow_blocks',start:0,count:old.length,blocks});
    return changes;
  }
  return after.pages.flatMap(({nodes,...settings},page)=>{
    const {nodes:previous,...priorSettings}=before.pages[page];
    const operations=equal(settings,priorSettings)?[]:[{op:'set_page',page,settings,replace:true}];
    const old=new Map(previous.map(node=>[node.id,node]));
    const remaining=new Set(nodes.map(node=>node.id));
    for (const node of previous) if (!remaining.has(node.id)) operations.push({op:'delete_node',page,node_id:node.id});
    const order=previous.filter(node=>remaining.has(node.id)).map(node=>node.id);
    for (const node of nodes) {
      if (!old.has(node.id)) { operations.push({op:'add_node',page,node});order.push(node.id); }
      else if (!equal(old.get(node.id),node)) operations.push({op:'update_node',page,node_id:node.id,patch:node,replace:true});
    }
    nodes.forEach(({id},z_index)=>{
      const index=order.indexOf(id);
      if (index!==z_index) {
        operations.push({op:'reorder_node',page,node_id:id,z_index});
        order.splice(z_index,0,order.splice(index,1)[0]);
      }
    });
    return operations;
  });
}

export function history(initial) {
  let current=copy(initial);
  const past=[], future=[];
  return {
    get value(){return copy(current);},
    get canUndo(){return past.length>0;},
    get canRedo(){return future.length>0;},
    commit(next) {
      const operations=diff(current,next);
      if (!operations.length) return false;
      const result=apply(current,operations);
      past.push(diff(result,current));
      if (past.length>100) past.shift();
      future.length=0;
      current=result;
      return true;
    },
    step(direction) {
      const [from,to]=direction==='undo'?[past,future]:[future,past];
      if (!from.length) return false;
      const next=apply(current,from.pop());
      to.push(diff(next,current));
      current=next;
      return true;
    }
  };
}
