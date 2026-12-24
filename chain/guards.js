// Browser-only validation using ephemeral keys, inert test messages and no RPC transport.
import {Keypair,TransactionInstruction,VersionedTransaction} from '@solana/web3.js';
import {ed25519} from '@noble/curves/ed25519';
import {execute,shares,lamports} from './network.js';
import {publish} from './storage.js';
import bs58 from 'bs58';

export async function guards(){
  const saveFetch=window.fetch;
  let uploads=0;
  window.fetch=async (url,init)=>{
    if(url!=='https://turbo.ardrive.io/tx/solana')throw Error('Unexpected network request');
    // Compute a local data-item ID from the signature to exercise receipt matching.
    const raw=new Uint8Array(init.body);
    const hash=await crypto.subtle.digest("SHA-256",raw.slice(2,66));
    if(uploads===2){
      const text=new TextDecoder().decode(raw);
      if(!text.endsWith(JSON.stringify({name:"Plain",symbol:"PLN",description:"Text only"}))||text.includes("Todozzy")||text.includes("App-Name"))throw Error("Unexpected metadata fields");
    }
    uploads++;
    return Response.json({id:btoa(String.fromCharCode(...new Uint8Array(hash))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')});
  };
  try{
    const key=Keypair.generate(),payer=key.publicKey;
    const wallet={publicKey:payer,signMessage:async msg=>({signature:ed25519.sign(msg,key.secretKey.slice(0,32))})};
    const uri=await publish(wallet,{name:'Test',symbol:'QA',description:'Offline test'},new Blob(['no upload'],{type:'image/png'}),()=>{});
    if(!uri.startsWith('https://arweave.net/')||uploads!==2)throw Error('Storage message round trip failed.');
    await publish(wallet,{name:"Plain",symbol:"PLN",description:"Text only",textOnly:"yes"},null,()=>{});
    if(uploads!==3)throw Error("Wrong upload count");
    for(const values of [[],['123','123'],['301593180'],Array.from({length:9},(_,i)=>String(i+1))]){
      let accepted=true;try{shares(values)}catch{accepted=false}
      if(accepted)throw Error("Unsafe recipient list");
    }
    if(lamports('0.000000001').toString()!=='1'||shares(['1','2','3']).reduce((n,r)=>n+r.shareBps,0)!==10000)throw Error("Allocation error");
    const results=[];
    for(const mode of ['ok','declined','expired','changed','bad signature','lost response']){
      let sent=0,checkpoint='',signed=0;
      const c={
        getLatestBlockhash:async()=>({blockhash:Keypair.generate().publicKey.toBase58(),lastValidBlockHeight:400}),
        getBlockHeight:async()=>mode==='expired'?500:100,
        getBalance:async()=>10000,
        isBlockhashValid:async()=>({value:true}),
        simulateTransaction:async()=>({value:{accounts:[{lamports:5000}],unitsConsumed:300}}),
        sendRawTransaction:async data=>{
          sent++;
          if(mode==='lost response')throw Error("Offline transport interrupted");
          return bs58.encode(VersionedTransaction.deserialize(data).signatures[0]);
        },
        getSignatureStatuses:async()=>({value:[{confirmationStatus:'finalized',err:null}]})
      };
      wallet.signTransaction=async tx=>{
        signed++;
        if(mode==='changed')tx.message.recentBlockhash=Keypair.generate().publicKey.toBase58();
        tx.sign([key]);
        if(mode==='bad signature')tx.signatures[0].fill(0);
        return tx;
      };
      const inert=new TransactionInstruction({programId:Keypair.generate().publicKey,keys:[],data:Buffer.from('offline-test')});
      const ctx={c,payer,setup:[],tables:[],distribution:true,ixs:[inert]};
      let ok=false;
      try{const id=await execute(ctx,wallet,(_,sig)=>checkpoint=sig,()=>mode!=='declined');ok=!!id&&checkpoint===id}catch(e){if(['ok','lost response'].includes(mode))throw e}
      if(ok!==['ok','lost response'].includes(mode)||sent!==Number(ok)||signed!==Number(mode!=='declined'))throw Error("Unexpected outcome: "+mode);
      results.push(mode);
    }
    return {storageSignatures:uploads,passed:results};
  }finally{window.fetch=saveFetch}
}