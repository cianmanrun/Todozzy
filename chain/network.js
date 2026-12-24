import './shim.js';
import {PublicKey,Keypair,Connection,SendTransactionError,TransactionInstruction,TransactionMessage,VersionedTransaction,SystemProgram,ComputeBudgetProgram,AddressLookupTableProgram,AddressLookupTableAccount} from "@solana/web3.js";
import {TOKEN_2022_PROGRAM_ID} from "@solana/spl-token";
import {OnlinePumpSdk,PUMP_SDK,PUMP_PROGRAM_ID,PUMP_FEE_PROGRAM_ID,socialFeePda,Platform,creatorVaultPda,feeSharingConfigPda,bondingCurvePda,isSharingConfigEditable,newBondingCurve,getBuyV3TokenAmountFromQuoteAmount} from "@pump-fun/pump-sdk";
import {ed25519} from '@noble/curves/ed25519';
import BN from "bn.js";
import bs58 from "bs58";
export const operator = "301593180";
const MEMO = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
export const INDEX = PublicKey.findProgramAddressSync([Buffer.from('todozzy-launch-board-v1')],MEMO)[0];
const prefix = 'TDZ1|';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const chain="5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d";
const connections=['https://solana-rpc.publicnode.com','https://solana.api.pocket.network'].map(endpoint=>new Connection(endpoint,{commitment:'confirmed',disableRetryOnRateLimit:true,fetch:(url,init)=>fetch(url,{...init,signal:AbortSignal.timeout(10500)})}));
export async function read(fn) {
  let last;
  for(const c of connections) try { if(await c.getGenesisHash()===chain)return await fn(c); }catch(e){last=e}
  throw last || Error('Solana mainnet is unavailable. Retry later.');
}
const vault=id=>socialFeePda(String(id),Platform.GitHub);
export function shares(ids){
  if(!Array.isArray(ids)||!ids.length||ids.length>8||new Set([...ids,operator]).size!==ids.length+1||ids.some(id=>!/^[1-9]\d{0,14}$/.test(id))) throw Error("Use 1–8 distinct GitHub developers, excluding the AI account.");
  return [...ids,operator].map((id,i)=>({id,address:vault(id),shareBps:id===operator?2000:Math.floor(8000/ids.length)+Number(i<8000%ids.length)}))
}
export function lamports(input) {
  if(!/^(0|[1-9]\d{0,6})(\.\d{1,9})?$/.test(input)||Number(input)>1000000)throw Error("Use a SOL amount with up to 9 decimals.");
  const [whole,fraction='']=input.split('.');
  return new BN(whole+fraction.padEnd(9,'0'));
}
function requireQuota(r){
 if(r.status!==429&&r.status!==403)return r;
 const reset=Number(r.headers.get('x-ratelimit-reset'));
 throw Error("GitHub live verification unavailable. No signature requested. "+(reset?"Retry after "+new Date(reset*1000).toISOString().slice(11,19)+" UTC.":"Retry later."));
}
export async function identity(name) {
  if(!/^[\w-]{1,39}$/.test(name))throw Error("Check the GitHub username.");
  const r=await fetch('https://api.github.com/users/'+name,{cache:'no-store',signal:AbortSignal.timeout(10000)}).then(requireQuota);
  if(!r.ok)throw Error('GitHub could not verify @'+name+'. Check the username or retry later.');
  const x=await r.json();
  if(x.type!=='User'||x.login.toLowerCase()!==name.toLowerCase()||!Number.isSafeInteger(x.id))throw Error("Use an individual GitHub account: @"+name);
  return {id:String(x.id),user:x.login};
}
export async function resolve(d,users){
  const [i,...people]=await Promise.all([fetch('https://api.github.com/repos/'+d.repo+'/issues/'+d.issue,{cache:'no-store',signal:AbortSignal.timeout(10000)}).then(requireQuota).then(r=>r.ok?r.json():null),...[...users.map(u=>u.user),'cianmanrun'].map(identity)]);
  if(!i||i.state!=='open'||i.pull_request||i.locked||i.html_url.toLowerCase()!==('https://github.com/'+d.repo+'/issues/'+d.issue).toLowerCase())throw Error('Choose an open, unlocked issue in its original repository.');
  if(people.at(-1).id!==operator)throw Error("The operations account has changed. Launch stopped.");
  return shares(people.slice(0,-1).map(p=>p.id)).map((x,i)=>({...x,user:people[i].user}));
}
const mk=(payer,instructions,recentBlockhash,tables=[])=>new VersionedTransaction(new TransactionMessage({payerKey:payer,recentBlockhash,instructions}).compileToV0Message(tables));
function fits(tx){try{return tx.serialize().length<=1232}catch{return false}}
export async function instructions(c,payer,mint,d,ids,uri) {
  const list=shares(ids);
  if(!/^[\w.-]+\/[\w.-]+$/.test(d.repo)||!/^\d{1,10}$/.test(d.issue)||!d.name.trim()||Buffer.byteLength(d.name)>32||!(/^[A-Z0-9]{1,10}$/.test(d.ticker))||!/^https:\/\//.test(uri)||Buffer.byteLength(uri)>200)throw Error("Check the issue, 32-byte token name, ticker and 200-byte metadata URL.");
  const sdk=new OnlinePumpSdk(c),budget=lamports(d.buy);
  const accounts=await c.getMultipleAccountsInfo(list.map(s=>s.address));
  const ixs=[ComputeBudgetProgram.setComputeUnitLimit({units:1350000})];
  for(const [idx,row] of list.entries()){
    if(!accounts[idx])ixs.push(await PUMP_SDK.createSocialFeePda({payer,userId:row.id,platform:Platform.GitHub}));
    else if(!accounts[idx].owner.equals(PUMP_FEE_PROGRAM_ID))throw Error("Unexpected owner for a reward account.");
  }
  const rewardCount=ixs.length-1;
  ixs.push(await PUMP_SDK.createV2Instruction({mint,name:d.name,symbol:d.ticker,uri,creator:payer,user:payer,mayhemMode:false}),
    await PUMP_SDK.createFeeSharingConfig({creator:payer,mint,pool:null}),
    await PUMP_SDK.updateFeeShares({authority:payer,mint,currentShareholders:[payer],newShareholders:list.map(({address,shareBps})=>({address,shareBps})),bondingCurveComplete:false}));
  let amount=new BN(0);
  if(!budget.isZero()){
    const [global,feeConfig]=await Promise.all([sdk.fetchGlobal(),sdk.fetchFeeConfig()]);
    const curve=newBondingCurve(global);
    curve.creator=feeSharingConfigPda(mint);
    amount=getBuyV3TokenAmountFromQuoteAmount({global,feeConfig,mintSupply:curve.tokenTotalSupply,bondingCurve:curve,amount:budget,curveBaseTokenBalance:curve.tokenTotalSupply});
    if(amount.isZero())throw Error('Increase the first buy or select zero.');
    ixs.push(...await PUMP_SDK.buyExactQuoteInV3Instructions({buybackFeeRecipient:global.buybackFeeRecipients[0],bondingCurve:curve,associatedUserAccountInfo:null,mint,user:payer,amount,quoteAmount:budget,slippage:0,tokenProgram:TOKEN_2022_PROGRAM_ID}));
  }
  ixs.push(SystemProgram.transfer({fromPubkey:payer,toPubkey:INDEX,lamports:0}),new TransactionInstruction({programId:MEMO,keys:[],data:Buffer.from(prefix+[d.repo,d.issue,ids.join(',')].join('|'))}));
  return {ixs,amount,rewardCount};
}
export async function preflight(wallet,buy){
 const payer=new PublicKey(String(wallet.publicKey));
 if(!PublicKey.isOnCurve(payer.toBytes()))throw Error('Connect a standard Solana signing account.');
 return read(async c=>{
   const [account,block,minRent]=await Promise.all([c.getAccountInfo(payer),c.getLatestBlockhash(),c.getMinimumBalanceForRentExemption(82)]);
   const fee=(await c.getFeeForMessage(mk(payer,[],block.blockhash).message)).value;
   if(!fee)throw Error('Could not verify the network fee. Please retry.');
   const balance=account?.lamports||0;
   if(account&&(!account.owner.equals(SystemProgram.programId)||account.executable||account.data.length))throw Error("Select a standard Solana wallet as fee payer.");
   const minimum=lamports(buy).toNumber()+fee*2+minRent;
   if(balance<minimum)throw Error("Insufficient SOL for the first buy, network fee and mint rent. Mainnet balance: "+balance/1e9+" SOL. No upload started.");
   return {balance,fee:fee*2};
 });
}
export async function prepare(wallet,d,people,uri){
 const payer=new PublicKey(wallet.publicKey.toString()),mint=Keypair.generate(),ids=people.slice(0,-1).map(p=>p.id);
 return read(async c=>{
 const {ixs,amount,rewardCount}=await instructions(c,payer,mint.publicKey,d,ids,uri);
 const {blockhash}=await c.getLatestBlockhash();
 const ctx={c,payer,mint,ids,ixs,amount,uri,tables:[],setup:[],rent:0};
 const key='gitzec:lookup.'+payer;
 const saved=localStorage.getItem(key);
 if(saved && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(saved)){
   const lut=(await c.getAddressLookupTable(new PublicKey(saved))).value;
   if(lut?.isActive()&&lut.state.authority?.equals(payer))ctx.tables=[lut];
 }
 if(!fits(mk(payer,ixs,blockhash,ctx.tables))){
   const extra=await c.getAddressLookupTable(new PublicKey("Hyif6eWb8x88RVrvjPfabsgRYnwkVnyByEXTVTXbUcyP")).catch(()=>null);
   if(extra?.value?.isActive())ctx.tables.push(extra.value);
 }
 if(!fits(mk(payer,ixs,blockhash,ctx.tables))){
   const [create,address]=AddressLookupTableProgram.createLookupTable({authority:payer,payer,recentSlot:await c.getSlot("finalized")});
   const keys=new Map(),programs=new Set(ixs.map(i=>String(i.programId)));
   for(const ix of ixs)for(const k of ix.keys)if(!k.isSigner&&!programs.has(String(k.pubkey))&&!k.pubkey.equals(mint.publicKey))keys.set(String(k.pubkey),k.pubkey);
   const all=[...keys.values()];
   const placeholder=new AddressLookupTableAccount({key:address,state:{authority:payer,deactivationSlot:2n**64n-1n,lastExtendedSlot:0,lastExtendedSlotStartIndex:0,addresses:all}});
   // Large groups may need their empty Pump reward accounts provisioned first.
   // Mint creation, the permanent split, the buy and the index must stay atomic.
   if(!fits(mk(payer,ixs,blockhash,[placeholder]))&&rewardCount){
     ctx.rewardSetup=[ixs[0],...ixs.splice(1,rewardCount)];
     const extra=mk(payer,ctx.rewardSetup,blockhash);
     if(!fits(extra))throw Error("The reward setup exceeds the Solana transaction limit.");
     ctx.rewardCost=(await simulate(c,extra,payer)).cost;
   }
   if(!fits(mk(payer,ixs,blockhash,[placeholder])))throw Error("Packet too large. Shorten the metadata URL or reduce the recipient count.");
   if(all.length>25){
     placeholder.state.addresses=all.slice(0,25);
     if(fits(mk(payer,ixs,blockhash,[placeholder])))all.length=25;
   }
   for(let i=0;i<all.length;i+=25){
     const extend=AddressLookupTableProgram.extendLookupTable({payer,authority:payer,lookupTable:address,addresses:all.slice(i,i+25)});
     const batch=i?[extend]:[create,extend];
     if(!fits(mk(payer,batch,blockhash)))throw Error('Lookup table setup exceeds the packet limit.');
     ctx.setup.push(batch);
   }
   ctx.rent=await c.getMinimumBalanceForRentExemption(56+all.length*32);
   ctx.address=address;
   ctx.key=key;
 }
 const fee=(await c.getFeeForMessage(mk(payer,[],blockhash).message)).value;
 if(fee==null) throw Error('Quote expired. Retry.');
 ctx.networkFee=fee*(ctx.setup.length+2+Number(!!ctx.rewardSetup));
 ctx.rewardRent=Math.max(0,(ctx.rewardCost||0)-fee);
 ctx.balance=await c.getBalance(payer);
 if(ctx.balance<=ctx.networkFee+ctx.rent+ctx.rewardRent+lamports(d.buy).toNumber()+await c.getMinimumBalanceForRentExemption(82))throw Error("Insufficient SOL for the first buy, network fees and account rent. Balance: "+ctx.balance/1e9+" SOL.");
 return ctx;
 });
}
function checkAllocation(mint,ids,info){
 if(!info?.owner.equals(PUMP_FEE_PROGRAM_ID))return false;
 const cfg=PUMP_SDK.decodeSharingConfig(info),rows=shares(ids);
 return cfg.mint.equals(mint)&&!isSharingConfigEditable({sharingConfig:cfg})&&cfg.shareholders.length===rows.length&&rows.every(r=>cfg.shareholders.some(s=>s.shareBps===r.shareBps&&s.address.equals(r.address)));
}
export async function simulate(c,tx,payer,mint,ids){
 const before=await c.getBalance(payer);
 const r=await c.simulateTransaction(tx,{sigVerify:false,commitment:"confirmed",accounts:{encoding:"base64",addresses:[payer.toString(),...(mint?[feeSharingConfigPda(mint).toString()]:[])]}});
 if(r.value.err)throw Error('Simulation failed. '+(r.value.logs||[]).filter(s=>/Error Message|insufficient|failed|invalid/i.test(s)).slice(0,3).join(' ').slice(0,320)+' '+JSON.stringify(r.value.err));
 const [after,cfg]=r.value.accounts||[];
 if(!after)throw Error("Simulation did not return a balance.");
 if(mint&&(!cfg||!checkAllocation(mint,ids,{owner:new PublicKey(cfg.owner),data:Buffer.from(cfg.data[0],"base64")})))throw Error("Simulation did not verify the locked 80/20 split.");
 return {cost:before-after.lamports,units:r.value.unitsConsumed};
}
export async function execute(ctx,wallet,progress,approve){
 const {c,payer,mint,ids}=ctx;
 async function send(ixs,launch,kind="setup"){
   if(wallet.publicKey?.toString()!==payer.toString())throw Error('Wallet changed. Review again.');
   const block=await c.getLatestBlockhash();
   const tx=mk(payer,ixs,block.blockhash,launch||ctx.distribution?ctx.tables:[]);
   if(!fits(tx))throw Error('Transaction exceeds the packet limit.');
   const sim=await simulate(c,tx,payer,launch?mint.publicKey:null,ids);
   if(!await approve(sim,launch,kind))throw Error('Stopped before signing.');
   if(wallet.publicKey?.toString()!==payer.toString()||!await c.isBlockhashValid(block.blockhash).then(r=>r.value))throw Error("Wallet changed or review expired. Prepare again.");
   if(launch)tx.sign([mint]);
   const bytes=Buffer.from(tx.message.serialize());
   const response=await wallet.signTransaction(tx);
   if(wallet.publicKey?.toString()!==payer.toString())throw Error('The wallet changed. Nothing was sent.');
   const result=Array.isArray(response)?response[0]:response;
   const signed=result?.signedTransaction?VersionedTransaction.deserialize(result.signedTransaction):result;
   if(!signed?.message || !bytes.equals(Buffer.from(signed.message.serialize())))throw Error('Wallet did not return the reviewed transaction.');
   // Some injected wallets return only their own signature. Restore the mint
   // signature only after checking every byte against the reviewed message.
   if(launch)signed.sign([mint]);
   const signerKeys=signed.message.staticAccountKeys.slice(0,signed.message.header.numRequiredSignatures);
   if(signerKeys.length!==signed.signatures.length||signerKeys.some((key,i)=>!ed25519.verify(signed.signatures[i],bytes,key.toBytes())))throw Error('A required signature is invalid. Nothing was sent.');
   if(await c.getBlockHeight('confirmed')>block.lastValidBlockHeight)throw Error('Wallet approval took too long. Review again. Nothing was sent.');
   const sig=bs58.encode(signed.signatures[0]);
   progress(launch?'submitted':kind,sig,block.lastValidBlockHeight);
   try{
     const accepted=await c.sendRawTransaction(signed.serialize(),{skipPreflight:false,preflightCommitment:'confirmed',maxRetries:2});
     if(accepted!==sig)throw Error('Unexpected RPC receipt.');
   }catch(err){
     if(err instanceof SendTransactionError&&Array.isArray(err.logs)){
       progress('rejected',sig,block.lastValidBlockHeight);
       throw Error("Solana rejected preflight. No transaction landed. "+err.logs.filter(s=>/insufficient|failed|Error Message/i.test(s)).slice(-2).join(' ').slice(0,180));
     }
     // A timeout after send is ambiguous. Query the exact signature, never mint twice.
   }
   for(let i=0;i<65;i++){
     const state=await c.getSignatureStatuses([sig],{searchTransactionHistory:true}).then(r=>r.value[0]).catch(()=>null);
     if(state?.err)throw Error("Transaction failed. Inspect the receipt before retrying.");
     if(state&&['finalized','confirmed'].includes(state.confirmationStatus))return sig;
     await delay(1400);
   }
   throw Error("Confirmation pending. Check the signature in Launch history before retrying.");
 }
 if(ctx.rewardSetup)await send(ctx.rewardSetup,false,"rewards");
 for(const batch of ctx.setup)await send(batch,false);
 if(ctx.setup.length){
   localStorage.setItem(ctx.key,String(ctx.address));
   for(let n=0;n<25;n++){
     const res=await c.getAddressLookupTable(ctx.address);
     if(res.value && res.context.slot>res.value.state.lastExtendedSlot){ctx.tables=[res.value];break}
     await delay(800);
   }
   if(!ctx.tables[0]?.key.equals(ctx.address))throw Error("Setup recorded. Wait for activation and prepare again.");
 }
 return send(ctx.ixs,!ctx.distribution);
}
export async function verify(signature){
 if(!/^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(signature))throw Error("Enter a Solana transaction signature.");
 return read(async c=>{
   const tx=await c.getParsedTransaction(signature,{commitment:'finalized',maxSupportedTransactionVersion:0});
   if(!tx?.meta)throw Error('No finalized receipt yet. Check the signature and retry.');
   if(tx.meta.err)return null;
   const ix=tx.transaction.message.instructions;
   const memos=ix.filter(i=>i.programId.equals(MEMO)&&typeof i.parsed==='string'&&i.parsed.startsWith(prefix));
   if(memos.length!==1||!ix.some(i=>i.programId.equals(SystemProgram.programId)&&i.parsed?.type==='transfer'&&i.parsed.info.destination===String(INDEX)&&i.parsed.info.lamports===0))return null;
   const [,repo,issue,rawIds,extra]=memos[0].parsed.split('|');
   const creates=ix.filter(i=>i.programId.equals(PUMP_PROGRAM_ID)&&i.data&&Buffer.from(bs58.decode(i.data)).subarray(0,8).equals(Buffer.from([214,144,76,236,95,139,49,180])));
   if(creates.length!==1||!creates[0].accounts?.length)return null;
   const key=String(creates[0].accounts[0]);
   if(extra!==undefined||!/^[-\w.]+\/[-\w.]+$/.test(repo)||!/^\d{1,10}$/.test(issue))return null;
   const ids=rawIds.split(','),mint=new PublicKey(key),sharing=feeSharingConfigPda(mint);
   const create=ix.find(i=>i.programId.equals(PUMP_PROGRAM_ID)&&i.accounts?.[0]?.equals(mint)&&i.data);
   if(!create||!ix.some(i=>i.programId.equals(PUMP_FEE_PROGRAM_ID)&&i.accounts?.some(k=>k.equals(sharing))))return null;
   const raw=Buffer.from(bs58.decode(create.data));
   if(!raw.subarray(0,8).equals(Buffer.from([214,144,76,236,95,139,49,180])))return null;
   let pos=8;
   const next=()=>{const n=raw.readUInt32LE(pos);pos+=4;if(n>200||pos+n>raw.length)throw Error("Malformed token record.");pos+=n;return raw.subarray(pos-n,pos).toString()};
   const name=next(),symbol=next(),uri=next();
   const [a,b]=await c.getMultipleAccountsInfo([bondingCurvePda(mint),sharing],{commitment:'finalized',minContextSlot:tx.slot});
   if(!a?.owner.equals(PUMP_PROGRAM_ID)||!checkAllocation(mint,ids,b))return null;
   const curve=PUMP_SDK.decodeBondingCurve(a);
   if(!curve.creator.equals(sharing)||!curve.quoteMint.equals(PublicKey.default))return null;
   const created=new Date(tx.blockTime*1000).toISOString();
   return {signature,repo,issue,name,symbol,uri,mint:key,created,updated:created,slot:tx.slot,confirmed:true,config:String(sharing),recipients:shares(ids).map(r=>({...r,address:String(r.address)}))};
 });
}
export async function board(before){
 const list=await read(c=>c.getSignaturesForAddress(INDEX,{limit:20,...(before?{before}:{})},"finalized"));
 const sigs=list.filter(s=>!s.err&&(!s.memo||s.memo.includes(prefix)));
 const records=[];let failed=0;
 for(let i=0;i<sigs.length;i+=3){
   for(const r of await Promise.allSettled(sigs.slice(i,i+3).map(s=>verify(s.signature)))){
     if(r.status==='rejected')failed++;
     else if(r.value)records.push(r.value);
   }
 }
 return {records,failed,before:list.length===20?list.at(-1).signature:null};
}
export async function vaultInfo(id){
 const address=vault(id);
 return read(async c=>{
   const info=await c.getAccountInfo(address,'finalized');
   if(info&&!info.owner.equals(PUMP_FEE_PROGRAM_ID))throw Error('Reward account owner mismatch.');
   const rent=info?await c.getMinimumBalanceForRentExemption(info.data.length):0;
   return {address:String(address),exists:!!info,lamports:info?Math.max(0,info.lamports-rent):0};
 });
}
export async function status(sig,lastHeight){
 const states=await Promise.allSettled(connections.map(async c=>{
   if(await c.getGenesisHash()!==chain)throw Error("Invalid cluster");
   const r=(await c.getSignatureStatuses([sig],{searchTransactionHistory:true})).value[0];
   if(r)return r.err?'failed':r.confirmationStatus;
   return await c.getBlockHeight('finalized')>lastHeight+32?'expired':'pending';
 }));
 const values=states.filter(v=>v.status==='fulfilled').map(v=>v.value);
 if(values.includes('finalized'))return 'finalized';
 if(values.some(v=>v==='processed'||v==='confirmed'))return 'confirming';
 if(values.includes('failed'))return 'failed';
 if(values.length===connections.length&&values.every(v=>v==='expired'))return 'expired';
 return values.includes('pending')?'pending':'unknown';
}

export async function distribution(sig,wallet) {
 const r=await verify(sig);
 if(!r)throw Error("No verified launch found.");
 return read(async c=>{
   const sdk=new OnlinePumpSdk(c),mint=new PublicKey(r.mint);
   const info=await sdk.getMinimumDistributableFee(mint);
   const data={amount:info.distributableFees.toString(),can:info.canDistribute&&!info.distributableFees.isZero(),record:r};
   if(!wallet||!data.can)return data;
   const payer=new PublicKey(String(wallet.publicKey));
   const {instructions}=await sdk.buildDistributeCreatorFeesInstructions(mint,{payer});
   const ixs=[ComputeBudgetProgram.setComputeUnitLimit({units:1200000}),...instructions];
   const tables=[];
   const saved=localStorage.getItem("gitzec:lookup."+payer);
   if(saved){
     const t=(await c.getAddressLookupTable(new PublicKey(saved))).value;
     if(t?.isActive()&&t.state.authority?.equals(payer))tables.push(t);
   }
   data.context={c,payer,setup:[],tables,ixs,distribution:true};
   return data;
 });
}
