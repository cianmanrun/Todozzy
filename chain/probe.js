import {read,prepare,simulate} from './network.js';
import {PublicKey,VersionedTransaction,TransactionMessage} from '@solana/web3.js';
import {PUMP_PROGRAM_ID} from '@pump-fun/pump-sdk';
export async function probe(){
  // Use an existing public fee payer only as a read-only balance in unsigned simulations.
  const wallet=await read(async c=>{
    const list=await c.getSignaturesForAddress(PUMP_PROGRAM_ID,{limit:20});
    for(const s of list.filter(x=>!x.err).slice(0,5)){
      const t=(await c._rpcRequest("getTransaction",[s.signature,{encoding:"jsonParsed",commitment:"confirmed",maxSupportedTransactionVersion:1}])).result;
      if(t?.meta.postBalances[0]>80000000)return {publicKey:new PublicKey(t.transaction.message.accountKeys[0].pubkey)};
    }
    throw Error("No public simulation account found");
  });
  const samples=[];
  for(const buy of ['0','0.001']){
    const d={repo:'zcash/zips',issue:'1',name:'QA',ticker:'QA',buy};
    const ctx=await prepare(wallet,d,[{id:'6041133'},{id:'301593180'}],buy==='0'?'https://arweave.net/'+'a'.repeat(43):'https://t.co/');
    const {c,payer,ixs,mint,ids}=ctx;

    const tx=new VersionedTransaction(new TransactionMessage({payerKey:payer,recentBlockhash:(await c.getLatestBlockhash()).blockhash,instructions:ixs}).compileToV0Message(ctx.tables));
    let size;try{size=tx.serialize().length}catch{size='oversize'}
    samples.push([buy,size,ctx.setup.length,'complete']);
    if(size<=1232)try{samples.push(await simulate(c,tx,payer,mint.publicKey,ids))}catch(e){samples.push(e.message)}
  }
  for(const count of [1,4,8]){
    const list=Array.from({length:count},(_,i)=>({id:String(90000000+i)}));
    const ctx=await prepare(wallet,{repo:'zingolabs/zingo-pc',issue:'549',name:'Mainnet packet size check',ticker:'READONLY',buy:'0.01'},[...list,{id:'301593180'}],'https://arweave.net/'+'a'.repeat(43));
    const {c,payer}=ctx;
    if(ctx.setup.length){
      const tx=new VersionedTransaction(new TransactionMessage({payerKey:payer,recentBlockhash:(await c.getLatestBlockhash()).blockhash,instructions:ctx.setup[0]}).compileToV0Message());
      const setup=await simulate(c,tx,payer);
      samples.push({recipients:count,rewardSetupCost:ctx.rewardCost||0,setupCount:ctx.setup.length,firstSetupUnits:setup.units,packet:tx.serialize().length});
    }
  }
  return samples;
}
