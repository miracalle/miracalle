export const appPackage="mx.miracalle.app";
export const playProject="639332815225";
export const uploadHeader="X-Miracalle-Upload";
export const uploadAction="report_upload";
export type Platform="ios"|"android"|"web";
export type Challenge={nonce:string;register?:boolean;siteKey?:string};
export type UploadProof={token:string}|{assertion:string;attestation?:string};
type Request=(path:string,method:string,body:unknown)=>Promise<unknown>;
const hex=/^[a-f0-9]{64}$/;
export const unavailable="No se pudo verificar el envío. Tu borrador sigue en este dispositivo.";

export async function authorizeUpload(request:Request,platform:Platform,digest:string,
  answer:(challenge:Challenge)=>Promise<UploadProof>,keyId?:string){
  if(!hex.test(digest))throw Error(unavailable);
  const reply=await request("desafio","POST",{platform,digest,keyId}) as Challenge;
  if(typeof reply?.nonce!=="string"||!hex.test(reply.nonce)||
    platform==="web"&&(typeof reply.siteKey!=="string"||!/^0x[A-Za-z0-9_-]{15,60}$/.test(reply.siteKey))||
    platform==="ios"&&typeof reply.register!=="boolean")throw Error(unavailable);
  const proof=await answer(reply);
  const result=await request("verificar","POST",{nonce:reply.nonce,...proof}) as {grant?:string};
  if(typeof result?.grant!=="string"||!hex.test(result.grant))throw Error(unavailable);
  return result.grant;
}
