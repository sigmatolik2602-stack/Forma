import { S3Client, GetObjectCommand, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { fail } from './core.js';

let client, configuration;
function config() {
  const bucket=process.env.FORMA_S3_BUCKET;
  if (!bucket) return null;
  const options={region:process.env.AWS_REGION||'us-east-1',endpoint:process.env.FORMA_S3_ENDPOINT||undefined,
    forcePathStyle:Boolean(process.env.FORMA_S3_ENDPOINT),maxAttempts:2};
  const current=JSON.stringify(options);
  if (configuration!==current) {
    client=new S3Client(options);
    configuration=current;
  }
  return {client,bucket};
}
const signal=()=>({abortSignal:AbortSignal.timeout(12000)});
export const objectStorageEnabled=()=>Boolean(process.env.FORMA_S3_BUCKET);
export async function putAsset(key,bytes) {
  const found=config();
  if (!found) fail(503,'storage_unavailable');
  try {await found.client.send(new PutObjectCommand({Bucket:found.bucket,Key:key,Body:bytes,ContentType:'image/png'}),signal());}
  catch {fail(503,'storage_unavailable');}
}
export async function discardAsset(key) {
  const found=config();
  if (!found) return;
  try {await found.client.send(new DeleteObjectCommand({Bucket:found.bucket,Key:key}),signal());}
  catch { /* The database reservation is still cleared. */ }
}
export async function readAsset(row) {
  if (!row.object_key) return Buffer.from(row.data);
  const found=config();
  if (!found) fail(503,'storage_unavailable');
  try {
    const result=await found.client.send(new GetObjectCommand({Bucket:found.bucket,Key:row.object_key}),signal());
    if (result.ContentLength>5_000_000) {result.Body.destroy(); fail(503,'storage_unavailable');}
    const chunks=[];let size=0;
    for await (const chunk of result.Body) {
      size+=chunk.length;
      if (size>5_000_000) {result.Body.destroy();fail(503,'storage_unavailable');}
      chunks.push(chunk);
    }
    if (row.object_bytes!=null&&size!==row.object_bytes) fail(503,'storage_unavailable');
    return Buffer.concat(chunks);
  } catch {fail(503,'storage_unavailable');}
}
