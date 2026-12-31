import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const catalogPath=path.join(root,"Mint/catalog.json");
const source=process.argv[2]||"http://127.0.0.1:8111/witness/foldportrait-relations";
const registry=/^https?:/.test(source)?await fetch(source,{redirect:"error",signal:AbortSignal.timeout(20000)}).then(r=>{if(!r.ok)throw Error("Relation feed HTTP "+r.status);return r.json();}):JSON.parse(fs.readFileSync(path.resolve(source),"utf8"));
const catalog=JSON.parse(fs.readFileSync(catalogPath,"utf8"));
if(registry.schema!=="sovereign_standard_foldportrait_relations_v1"||!Array.isArray(registry.works)||registry.work_count!==registry.works.length)throw Error("Unexpected FoldPortrait relation schema");
const byID=new Map(registry.works.map(w=>[w.artifact_id,w]));
if(byID.size!==registry.works.length)throw Error("Duplicate FoldPortrait relation IDs");
const hex=/^[A-Fa-f0-9]{64}$/;
const issuer="rfYiNfgLefTAZGfEyun1EjG68mTtC75vDe";
const seen=new Set(),updates=[];
for(const work of catalog.works){
 const relation=byID.get(work.artifact_id);
 if(!relation||relation.file_sha256!==work.sha256)throw Error("Missing or mismatched canonical relation: "+work.artifact_id);
 if(relation.mint_status!=="minted")continue;
 const x=relation.xrpl;
 if(!(x?.validated===true&&x.network==="MAINNET"&&x.transaction_type==="NFTokenMint"&&x.transaction_result==="tesSUCCESS"&&x.witness_wallet===issuer&&hex.test(x.nftoken_id)&&hex.test(x.transaction_hash)&&Number.isSafeInteger(x.ledger_index)&&x.ledger_index>0&&!seen.has(x.nftoken_id)))throw Error("Invalid or duplicate validated mint receipt: "+work.artifact_id);
 seen.add(x.nftoken_id);
 const previous=work.xrpl;
 if(work.mint_status==="minted"&&previous?.nftoken_id&&previous.nftoken_id!==x.nftoken_id)throw Error("Conflicting already-recorded receipt: "+work.artifact_id);
 const publicXRPL=Object.fromEntries(["ledger_index","network","nftoken_id","transaction_hash","transaction_result","transaction_type","validated","witness_wallet"].map(k=>[k,x[k]]));
 const mp=path.resolve(root,work.metadata_file), safe=fs.realpathSync(path.join(root,"Mint"));
 const real=fs.realpathSync(mp);
 if(!real.startsWith(safe+path.sep))throw Error("Metadata path outside Mint");
 const meta=JSON.parse(fs.readFileSync(real,"utf8"));
 updates.push({work,real,meta,publicXRPL,newMint:work.mint_status!=="minted"});
}
for(const {work,real,meta,publicXRPL} of updates){
 work.mint_status="minted";work.xrpl=publicXRPL;meta.xrpl=publicXRPL;
 fs.writeFileSync(real,JSON.stringify(meta,null,2)+"\n");
}
fs.writeFileSync(catalogPath,JSON.stringify(catalog,null,2)+"\n");
console.log("Verified "+updates.length+" receipts; "+updates.filter(x=>x.newMint).length+" newly synchronized.");

