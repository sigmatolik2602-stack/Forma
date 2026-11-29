import {test} from 'node:test';
import assert from 'node:assert/strict';
import {apply,canonical,diff,history,legacy} from '../frontend/patch.js';

const a='f350d455-94d3-47cc-89ac-b331bd7aebfd';
const b='2258def5-85f9-46dd-bdc5-e49000369ed2';
const c='08b9bf14-f794-4575-9297-38e77e968842';
const canvas=canonical('canvas',{width:210,height:297,background:'#ffffff',elements:[
  {id:a,kind:'text',x:10,y:20,width:30,height:20,text:'Atlas'},
  {id:b,kind:'text',x:80,y:80,width:20,height:30,text:'{{person.full_name}}'}
],pages:[]});

test('manual and AI changes use reversible operations across editor modes',()=>{
  const edited=apply(canvas,[
    {op:'set_page',settings:{background:'#eef5ff'}},
    {op:'update_node',node_id:a,patch:{x:15}},
    {op:'delete_node',node_id:b},
    {op:'add_node',node:{id:c,kind:'text',x:15,y:70,width:90,height:25}},
    {op:'reorder_node',node_id:c,z_index:0}
  ]);
  assert.deepEqual(legacy(edited).elements.map(item=>item.id),[c,a]);
  assert.deepEqual(apply(edited,diff(edited,canvas)),canvas);
  const stack=history(canvas);
  assert.equal(stack.commit(edited),true);
  const flow=canonical('flow',{type:'doc',content:[{type:'paragraph'}]});
  assert.equal(stack.commit(flow),true);
  stack.step('undo');
  assert.deepEqual(stack.value,edited);
  stack.step('undo');
  assert.deepEqual(stack.value,canvas);
  stack.step('redo');
  stack.step('redo');
  assert.deepEqual(stack.value,flow);
  const altered=apply(flow,[{op:'replace_flow_blocks',start:0,count:1,blocks:[{type:'heading'}]}]);
  assert.equal(altered.flow_content.content[0].type,'heading');
});

test('invalid batches fail without modifying the document or history',()=>{
  const stack=history(canvas);
  const invalid=structuredClone(canvas);
  invalid.pages[0].nodes[0].x=205;
  assert.throws(()=>stack.commit(invalid),/invalid_document_properties/);
  assert.equal(stack.canUndo,false);
  assert.deepEqual(stack.value,canvas);
  assert.throws(()=>apply(canvas,[{op:'reorder_node',node_id:a,z_index:-1}]));
});
