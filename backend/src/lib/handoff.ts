import { createHash, randomUUID } from 'node:crypto';
import { UpdateCommand } from '@aws-sdk/lib-dynamodb';
import type { Bundle, User } from '@blanket-run/shared';
import { requireLocationAccess } from './auth.js';
import { getDocClient, tableName } from './db.js';
import { conflictError, forbiddenError } from './errors.js';

export type Stage='pickup'|'receipt';
const digest=(code:string)=>createHash('sha256').update(code).digest('hex');
export async function issuePass(bundle:Bundle, user:User, stage:Stage) {
  if(stage==='pickup') requireLocationAccess(user,'COLLECTION_ADMIN',bundle.collectionPointId);
  else if(bundle.claimedBy!==user.userId) throw forbiddenError('Only the delivering volunteer can show this receipt code.');
  const status=stage==='pickup'?'CLAIMED':'DELIVERED';
  if(bundle.status!==status||!bundle.requestId||!bundle.claimedBy||bundle.receivedQty!==undefined)
    throw conflictError('INVALID_STATE','This handoff is no longer pending.');
  const code=['K1',stage,bundle.bundleId,randomUUID()].join('.');
  const expiresAt=Date.now()+300000;
  try {
    await getDocClient().send(new UpdateCommand({
      TableName:tableName('Bundles'),Key:{bundleId:bundle.bundleId},
      UpdateExpression:'SET handoffDigest=:digest, handoffExpiry=:expiry, handoffVersion=:version, handoffStage=:stage',
      ConditionExpression:'#status=:status AND updatedAt=:version AND claimedBy=:owner AND requestId=:request AND attribute_not_exists(receivedQty)',
      ExpressionAttributeNames:{'#status':'status'},
      ExpressionAttributeValues:{':digest':digest(code),':expiry':expiresAt,':version':bundle.updatedAt,
        ':stage':stage,':status':status,':owner':bundle.claimedBy,':request':bundle.requestId},
    }));
  } catch(err) {
    if((err as Error).name==='ConditionalCheckFailedException') throw conflictError('INVALID_STATE','Refresh this trip first.');
    throw err;
  }
  return {code,expiresAt};
}

// Consume the code in the same conditional write as the existing handoff.
export function passCheck(code:string|undefined,stage:Stage) {
  return {
    condition:code?' AND handoffDigest=:digest AND handoffExpiry>:clock AND handoffVersion=updatedAt AND handoffStage=:stage':'',
    values:code?{':digest':digest(code),':clock':Date.now(),':stage':stage}:{},
    update:(code?', '+(stage==='pickup'?'pickupVerifiedAt':'receiptVerifiedAt')+' = :now':'')+
      ' REMOVE handoffDigest, handoffExpiry, handoffVersion, handoffStage',
  };
}
