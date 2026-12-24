const network = () => import("./chain/network.js");
const sol = n => (n/1e9).toFixed(9)+" SOL";
const txLink = sig => ext("https://solscan.io/tx/"+enc(sig), "Inspect transaction");
const acct = key => ext("https://solscan.io/account/"+enc(key),esc(key));
const scanError = e => /rejected|declined|cancel/i.test(e.message) ? "Wallet request declined. Check Launch history for any earlier steps." : String(e.message||e).slice(0,380);
function saveSubmission(kind,sig,height,mint){
  const rows=get("receipts",[]);
  save("receipts",[{kind,sig,height,mint:String(mint),at:new Date().toISOString()},...rows].slice(0,100));
}
async function reviewLaunch(d,users,art){
  const modal=$("#modal"),w=provider;
  if(!w?.publicKey){modal.close();return wallet(()=>{dialog("Review launch","");reviewLaunch(d,users,art)})}
  if(!w.signTransaction)return toast("This wallet cannot sign Solana v0 transactions.");
  const payer=String(w.publicKey);
  const active=()=>provider===w && String(w.publicKey)===payer && modal.open && view.isConnected;
  modal.innerHTML='<div class="row"><h2>Review launch</h2><button class="square" data-close aria-label="Close">'+icon("x")+'</button></div><div id="settle"></div>';
  const view=$("#settle");
  const stop=e=>{if(view.isConnected)view.innerHTML='<p class="note break" role="alert">'+esc(scanError(e))+'</p><div class="actions">'+cta("launches","Launch history")+'<button class="btn cream" data-close>Back to form</button></div>'};
  const next=(title,html,button,fn)=>{
    modal.scrollTop=0;
    view.innerHTML='<h3>'+esc(title)+'</h3>'+html+'<div class="actions"><button id="nextSign" class="btn black">'+button+'</button><button class="btn cream" data-close>Cancel</button></div>';
    $("#nextSign").onclick=async e=>{
      e.currentTarget.disabled=true;
      try{if(!active())throw Error("Reconnect the original account.");await fn()}catch(e){stop(e)}
    };
  };
  try{
    view.innerHTML='<p role="status">Checking GitHub identities and the open issue…</p>';
    const net=await network();
    net.lamports(d.buy);
    const people=await net.resolve(d,users);
    if(!active())return;
    const pending=get("receipts",[]).find(r=>r.kind==="submitted");
    if(pending){
      const state=await net.status(pending.sig,pending.height);
      if(!["failed","finalized"].includes(state))throw Error("Your last launch is "+state+". Inspect the saved signature in Launch history before another submission.");
    }
    const brief='<p><b>'+esc(d.name)+' · $'+esc(d.ticker)+'</b><br>'+esc(d.repo)+' #'+esc(d.issue)+' · '+esc(d.buy)+' SOL first buy</p><small class="break">Payer · '+esc(payer)+'</small>';
    const routes=people.map(p=>'<div class="record"><div class="break">'+ext("https://github.com/"+p.user,"@"+esc(p.user))+' · ID '+p.id+'<br><small>'+acct(p.address)+'</small></div><b>'+p.shareBps/100+'%</b></div>').join("");
    next("01 · Permanent creator shares",brief+routes+'<p>Verify every GitHub ID. The last account funds AI operations. This split cannot be edited after launch.</p><p class="note">'+(d.uri?'We will read and compare your existing public metadata.':'Publish your artwork and token details to Arweave. Two separate wallet messages sign permanent uploads. These are public even if you stop before launch. Storage credit may be required.')+'</p>',d.uri?'Check metadata':'Publish artwork & metadata',async()=>{
      const progress=s=>view.textContent=s;
      let uri=d.uri;
      if(uri){
        progress("Checking public metadata…");
        const url=new URL(uri);
        if(url.protocol!=='https:'||url.username||url.password)throw Error("Use public HTTPS metadata.");
        const r=await fetch(url,{credentials:"omit",referrerPolicy:'no-referrer',signal:AbortSignal.timeout(13000)});
        if(!r.ok)throw Error("Metadata unavailable. Check CORS access.");
        const meta=await r.json();
        if(meta.name!==d.name||meta.symbol!==d.ticker||meta.description!==d.description||!/^https:\/\/|^ipfs:\/\//.test(meta.image)||d.social&&![meta.website,meta.twitter].includes(d.social))throw Error("Metadata must match the name, ticker, description and social link, and include an image.");
      }else{
        const uploader=await import("./chain/storage.js");
        const blob=await (await fetch(art)).blob();
        uri=await uploader.publish(w,{...d,symbol:d.ticker,...(/^https:\/\/x\.com\//i.test(d.social)?{x:d.social}:{website:d.social})},blob,s=>{if(!active())throw Error('Review stopped.');progress(s)});
        if(active()){$("#uri").value=uri;save("launch",{...d,art,uri})}
      }
      if(!active())return;
      progress("Reading Solana mainnet and calculating setup costs…");
      const ctx=await net.prepare(w,d,people,uri);
      if(!active())return;
      next("02 · Solana mainnet",brief+'<p class="break">Mint · '+String(ctx.mint.publicKey)+'<br>'+ext(uri,"Public metadata")+'</p><p>First buy output · '+(Number(ctx.amount.toString())/1e6).toLocaleString("en-US",{maximumFractionDigits:6})+' tokens<br>Wallet balance · '+sol(ctx.balance)+'<br>Network fees · '+sol(ctx.networkFee)+'<br>Lookup table rent · '+sol(ctx.rent)+'</p><p>'+ctx.setup.length+' setup transaction(s), then one atomic launch. Setup rent can be spent even if you cancel later. The final simulation includes mint and account rent.</p>',"Simulate transaction",async()=>{
        view.textContent="Simulating on Solana mainnet…";
        const receipt=await net.execute(ctx,w,(kind,sig,height)=>{
          saveSubmission(kind,sig,height,ctx.mint.publicKey);
          view.innerHTML='<p>Waiting for confirmation… '+txLink(sig)+'</p>';
        },(sim,isLaunch)=>new Promise(resolve=>{
          if(!active())return resolve(false);
          const cancel=()=>resolve(false);
          modal.addEventListener("close",cancel,{once:true});
          next(isLaunch?"03 · Sign launch":"Sign lookup table setup",brief+'<p class="note">Simulated wallet debit including fees and rent<br><strong>'+sol(sim.cost)+'</strong></p>'+(isLaunch?'<p>Simulation verified permanent shares.</p>'+routes:'<p>This step creates or extends an address table only. Wait for the separate launch review.</p>'),"Review in wallet",()=>{
            modal.removeEventListener("close",cancel);
            view.textContent="Waiting for wallet approval…";
            resolve(true);
          });
        }));
        if(!active())return;
        view.innerHTML='<h3>Transaction confirmed</h3><p class="break">Mint · '+ctx.mint.publicKey+'</p><p>'+txLink(receipt)+'</p><p>Public indexing waits for finalization and a second check of the fee allocation.</p>'+cta("launches?sig="+receipt,"Verify launch");
      });
    });
  }catch(e){stop(e)}
}

function receiptCard(c){
  return panel(esc(c.name)+" · $"+esc(c.symbol),
   '<small>Finalized · '+day(c.created)+' · Slot '+c.slot+'</small><p>'+ext("https://github.com/"+c.repo+"/issues/"+c.issue,esc(c.repo)+" #"+c.issue)+'</p><p class="break">'+ext("https://solscan.io/token/"+c.mint,esc(c.mint))+'</p><div class="actions">'+ext("https://pump.fun/coin/"+c.mint,"View on pump.fun","btn black")+txLink(c.signature)+'<button class="btn cream" data-payout="'+esc(c.signature)+'">Check & distribute fees</button></div><p role="status"></p><details><summary>Verified fee split</summary>'+c.recipients.map(r=>'<div class="record"><div>'+ext("https://api.github.com/user/"+r.id,"GitHub ID "+r.id)+(r.id==="301593180"?" · AI":"")+'<br><small class="break">'+acct(r.address)+'</small></div><b>'+r.shareBps/100+'%</b></div>').join("")+'</details>');
}
async function markets(rows){
 for(let offset=0;offset<rows.length;offset+=30){
  const batch=rows.slice(offset,offset+30);
  const r=await fetch("https://api.dexscreener.com/tokens/v1/solana/"+batch.map(x=>x.mint).join(","),{cache:'no-store',signal:AbortSignal.timeout(9000)});
  if(!r.ok)throw Error("Market feed unavailable.");
  const pairs=await r.json();
  for(const c of batch){
   const best=pairs.filter(p=>p.chainId==='solana'&&p.baseToken?.address===c.mint&&["So11111111111111111111111111111111111111112","EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"].includes(p.quoteToken?.address)).sort((a,b)=>Number(b.volume?.h24||0)-Number(a.volume?.h24||0))[0];
   if(best){c.observed=new Date().toISOString();c.volume={"24h":best.volume?.h24,"1h":best.volume?.h1,"5m":best.volume?.m5}}
  }
 }
}
function syncBoard(coins,draw){
 const note=$("#chainStatus"),more=$("#older"),btn=$("#refreshChain");
 let cursor=null,busy=false;
 async function refresh(older=false){
   if(busy)return;
   busy=more.disabled=btn.disabled=true;
   note.textContent="Checking finalized Solana launches…";
   try{
     const net=await network(),page=await net.board(older?cursor:null);
     const rows=older?[...coins]:[];
     for(const r of page.records)if(!rows.some(c=>c.mint===r.mint))rows.push(r);
     coins.splice(0,coins.length,...rows);
     cursor=page.before;more.hidden=!cursor;
     if(route==="trending"&&coins.length)await markets(coins);
     note.textContent="Finalized · "+coins.length+" verified in loaded pages · "+new Date().toISOString().slice(11,19)+" UTC"+(page.failed?" · "+page.failed+" receipts unavailable. Retry.":"");
     draw();
   }catch(e){note.textContent="Live check unavailable. "+scanError(e);if(!coins.length)$("#coins").innerHTML=blank("Could not verify launches","Retry the mainnet lookup. An unavailable feed does not mean zero launches.")}
   finally{busy=more.disabled=btn.disabled=false}
 }
 btn.onclick=()=>refresh();more.onclick=()=>refresh(true);
 refresh();
 if(route==='trending')setInterval(()=>{if(!document.hidden&&!busy&&coins.length)markets(coins).then(draw).catch(()=>{draw();note.textContent='Market refresh failed. Stale volumes are excluded.'})},60000);
}
function receiptTools(){
 const target=$("#receiptTools");
 if(!target)return;
 const rows=get("receipts",[]);
 target.innerHTML=panel("Verify a launch",'<form id="checkReceipt">'+input("signature","Solana transaction signature","Paste a launch signature",params.get("sig"),"required")+'<button class="btn black">Verify on mainnet</button></form><div id="verified" role="status"></div>')+ (rows.length?panel("Submitted on this device",rows.map(r=>'<div class="record"><div>'+esc(r.kind==='setup'?'Lookup table':r.kind==='distribution'?'Distribution':'Launch')+' · '+day(r.at)+'<br>'+txLink(r.sig)+'</div>'+(r.kind!=='submitted'?'':a('launches?sig='+enc(r.sig),'Check status','inline'))+'</div>').join('')):'');
 $("#checkReceipt").onsubmit=async e=>{
   e.preventDefault();const el=$("#verified"),sig=$("#signature").value.trim();
   el.textContent="Verifying…";
   try{
    const net=await network(),row=rows.find(r=>r.sig===sig);
    if(row){const state=await net.status(sig,row.height);if(state!=='finalized'){el.textContent='Transaction status: '+state+'. Check the explorer before retrying.';return}}
    const result=await net.verify(sig);
    el.innerHTML=result?receiptCard(result):'<p>No matching successful Todozzy launch with locked shares.</p>';
   }catch(e){el.textContent=scanError(e)}
 };
 if(params.has('sig'))$("#checkReceipt").requestSubmit();
}
async function findClaims(e){
 e.preventDefault();
 const name=$("#handle").value.trim().replace(/^@/,''),el=$("#routes");
 el.textContent="Checking GitHub identity and Pump rewards…";
 try{
  const net=await network(),u=await net.identity(name),info=await net.vaultInfo(u.id);
  if(name!==$("#handle").value.trim().replace(/^@/,''))return;
  el.innerHTML='<div class="note break"><b>@'+esc(u.user)+' · GitHub ID '+u.id+'</b><p>'+acct(info.address)+'</p>'+(info.exists?'SOL above rent · '+sol(info.lamports):'No Pump reward account found.')+'<p>This is the account across Pump, including projects outside Todozzy. It excludes undistributed fees and is not proof of a payout.</p></div><div id="matching"></div>';
  let cursor=null,count=0;
  const more=document.createElement('button');more.type='button';more.className='btn cream';el.append(more);
  const matching=$("#matching");
  more.onclick=async()=>{
    more.disabled=true;more.textContent='Scanning finalized launches…';
    try{
     const page=await net.board(cursor);
     for(const c of page.records.filter(c=>c.recipients.some(r=>r.id===u.id))){matching.insertAdjacentHTML('beforeend',receiptCard(c));count++}
     cursor=page.before;
     more.hidden=!cursor;
     more.textContent='Scan older launches';
     if(!cursor&&!count)matching.textContent=page.failed?'Some receipts could not be verified.':'No matching Todozzy launches found.';
    }catch{more.textContent='Retry launch lookup'}finally{more.disabled=false}
  };more.click();
 }catch(err){el.textContent=scanError(err)}
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-payout]');
 if(!b||b.disabled)return;
 const output=b.parentElement.nextElementSibling;
 const sig=b.dataset.payout;
 b.disabled=true;output.textContent='Rechecking allocation and available creator fees…';
 try{
   const net=await network(),w=provider;
   const {record,amount,can,context}=await net.distribution(sig,w);
   const total=sol(Number(amount));
   output.textContent='Undistributed fees · '+total;
   if(!can){output.textContent+=' · Pump distribution threshold not met.';return}
   if(!w?.publicKey){output.textContent+=' · Connect a wallet to review distribution costs.';return}
   if(!w.signTransaction||!context||provider!==w)throw Error("Connect a signing wallet and retry.");
   await net.execute(context,w,(_,signature,height)=>{
     saveSubmission('distribution',signature,height,record.mint);
     output.innerHTML="Submitted · "+txLink(signature);
   },sim=>new Promise(resolve=>{
      dialog("Distribute creator fees",'<p class="break">Mint · '+esc(record.mint)+'</p><p>Move up to '+total+' to the locked Pump accounts. Your wallet pays the network costs. This does not withdraw anyone’s rewards.</p>'+record.recipients.map(r=>'<div class="record"><div class="break">'+acct(r.address)+'</div><b>'+r.shareBps/100+'%</b></div>').join('')+'<p>Simulated debit · '+sol(sim.cost)+'</p><button class="btn black" id="signFees">Review in wallet</button>');
      $("#modal").addEventListener("close",()=>resolve(false),{once:true});
      $("#signFees").onclick=()=>{resolve(provider===w);$("#modal").close()};
   })).then(signature=>{output.innerHTML="Confirmed · "+txLink(signature)});
 }catch(err){output.textContent=scanError(err)}
 finally{b.disabled=false}
});
