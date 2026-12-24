const network = () => import("./chain/network.js");
const sol = n => (n/1e9).toFixed(9)+" SOL";
const txLink = sig => ext("https://solscan.io/tx/"+enc(sig), "Inspect transaction");
const acct = key => ext("https://solscan.io/account/"+enc(key),esc(key));
const scanError = e => e.code===4001||/user rejected|user declined|request declined|user cancel/i.test(e.message) ? "Wallet request declined. Check Launch history for any earlier steps." : String(e.message||e).slice(0,380);
function saveSubmission(kind,sig,height,mint,payer){
  const rows=get("receipts",[]).filter(r=>r.sig!==sig);
  save("receipts",[{kind,sig,height,payer,mint:String(mint),at:new Date().toISOString()},...rows].slice(0,100));
}
async function withLaunchLock(payer,run){
 if(!navigator.locks)return run();
 return navigator.locks.request("todozzy-launch:"+payer,{ifAvailable:true},lock=>{
  if(!lock)throw Error("A launch is already in progress in another tab.");
  return run();
 });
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
    const [people,check]=await Promise.all([net.resolve(d,users),net.preflight(w,d.buy)]);
    if(!d.uri&&!w.signMessage)throw Error("This wallet cannot sign upload messages. Enter an existing HTTPS metadata URL.");
    if(!active())throw Error("The connected account changed. Start a new review.");
    async function checkPrior(){
    const pending=get("receipts",[]).find(r=>r.kind==="submitted"&&(!r.payer||r.payer===payer));
    if(pending){
      const state=await net.status(pending.sig,pending.height);
      if(!["failed","finalized","expired"].includes(state))throw Error("Your last launch is "+state+". Inspect the saved signature in Launch history before another submission.");
    }
    }
    await checkPrior();
    const brief='<p class="fine">Solana mainnet · Balance at review: '+sol(check.balance)+'</p><p><b>' +esc(d.name)+' · $'+esc(d.ticker)+'</b><br>'+esc(d.repo)+' #'+esc(d.issue)+' · '+esc(d.buy)+' SOL first buy</p><small class="break">Payer · '+esc(payer)+'</small>';
    const routes=people.map(p=>'<div class="record"><div class="break">'+ext("https://github.com/"+p.user,"@"+esc(p.user))+' · ID '+p.id+'<br><small>'+acct(p.address)+'</small></div><b>'+p.shareBps/100+'%</b></div>').join("");
    next("01 · Permanent creator shares",brief+routes+'<p>Verify every GitHub ID. The last account funds AI operations. This split cannot be edited after launch.</p><p class="note">'+(d.uri?'We will check your public metadata. The milestone and acceptance check stay on this device unless already in your metadata. The issue reference will be on Solana.':d.textOnly?'One wallet message publishes your name, ticker and description permanently on Arweave. No artwork or links. The Solana receipt still contains the issue reference and fee split.':'Publish your artwork and token details to Arweave. Two wallet messages sign permanent uploads, including your milestone and acceptance check. These are public even if you stop before launch. Storage credit may be required.')+'</p>',d.uri?'Check metadata':d.textOnly?'Publish text only':'Publish artwork & metadata',async()=>{
      const progress=s=>view.textContent=s;
      let uri=d.uri;
      if(uri){
        progress("Checking public metadata…");
        const url=new URL(uri);
        if(url.protocol!=='https:'||url.username||url.password)throw Error("Use public HTTPS metadata.");
        const r=await fetch(url,{credentials:"omit",referrerPolicy:'no-referrer',signal:AbortSignal.timeout(13000)});
        if(!r.ok)throw Error("Metadata unavailable. Check CORS access.");
        const meta=await r.json();
        if(d.textOnly && Object.keys(meta).sort().join(",")!=="description,name,symbol")throw Error("Text-only metadata must contain exactly name, symbol and description.");
        if(meta.name!==d.name||meta.symbol!==d.ticker||meta.description!==d.description||!d.textOnly&&!/^https:\/\/|^ipfs:\/\//.test(meta.image)||d.social&&![meta.website,meta.twitter].includes(d.social))throw Error("Metadata must match the name, ticker, description and social link, and match the selected artwork mode.");
      }else{
        const uploader=await import("./chain/storage.js");
        const blob=d.textOnly?null:await (await fetch(art)).blob();
        uri=await uploader.publish(w,{...d,symbol:d.ticker,...(/^https:\/\/x\.com\//i.test(d.social)?{x:d.social}:{website:d.social})},blob,s=>{if(!active())throw Error('Review stopped.');progress(s)});
        if(active()){$("#uri").value=uri;save("launch",{...d,art,uri})}
      }
      if(!active())throw Error("Review closed or account changed.");
      progress("Reading Solana mainnet and calculating setup costs…");
      const ctx=await net.prepare(w,d,people,uri);
      if(!active())throw Error("Wallet changed. Please review again.");
      next("02 · Solana mainnet",brief+'<p class="break">Mint · '+String(ctx.mint.publicKey)+'<br>'+ext(uri,"Public metadata")+'</p><p>First buy output · '+(Number(ctx.amount.toString())/1e6).toLocaleString("en-US",{maximumFractionDigits:6})+' tokens<br>Wallet balance · '+sol(ctx.balance)+'<br>Network fees · '+sol(ctx.networkFee)+'<br>Lookup table rent · '+sol(ctx.rent)+(ctx.rewardSetup?'<br>Reward account rent · '+sol(ctx.rewardRent):'')+'</p><p>'+(ctx.setup.length+Number(!!ctx.rewardSetup))+' setup transaction(s), then one atomic launch. Setup rent can be spent even if you cancel later. The final simulation includes mint and account rent.</p>',"Check costs & continue",()=>withLaunchLock(payer,async()=>{
        view.textContent="Checking the transaction on Solana mainnet…";
        await checkPrior();
        if(!active())throw Error("Review closed or wallet changed.");
        const current=await net.resolve(d,users);
        if(current.some((r,i)=>r.id!==people[i].id))throw Error("A GitHub account changed. Start a new review.");
        const receipt=await net.execute(ctx,w,(kind,sig,height)=>{
          saveSubmission(kind,sig,height,ctx.mint.publicKey,payer);
          view.innerHTML='<p>Waiting for confirmation… '+txLink(sig)+'</p>';
        },(sim,isLaunch,kind)=>new Promise(resolve=>{
          if(!active())return resolve(false);
          const cancel=()=>resolve(false);
          modal.addEventListener("close",cancel,{once:true});
          next(isLaunch?"03 · Sign launch":kind==="rewards"?"Set up Pump reward accounts":"Sign lookup table setup",brief+'<p class="note">Estimated mainnet debit including fees and rent<br><strong>'+sol(sim.cost)+'</strong></p>'+(isLaunch?'<p>Mainnet preflight verified the permanent shares. Signing submits the launch.</p>'+routes:kind==='rewards'?'<p>This step pays rent to open missing GitHub reward accounts. The coin is created separately.</p>'+routes:'<p>This step creates or extends an address table only. Wait for the separate launch review.</p>'),"Review in wallet",()=>{
            modal.removeEventListener("close",cancel);
            view.textContent="Waiting for wallet approval…";
            resolve(true);
          });
        }));
        if(!active())return;
        view.innerHTML='<h3>Transaction confirmed</h3><p class="break">Mint · '+ctx.mint.publicKey+'</p><p>'+txLink(receipt)+'</p><p>Public indexing waits for finalization and a second check of the fee allocation.</p>'+cta("launches?sig="+receipt,"Verify launch");
      }));
    });
  }catch(e){stop(e)}
}

function receiptCard(c){
  return panel('<span class="receiptTitle">'+coinLogo(c)+'<span>'+esc(c.name)+" · $"+esc(c.symbol)+"</span></span>",
   '<small>Finalized · '+day(c.created)+' · Slot '+c.slot+'</small><p>'+ext("https://github.com/"+c.repo+"/issues/"+c.issue,esc(c.repo)+" #"+c.issue)+'</p><p class="break">'+ext("https://solscan.io/token/"+c.mint,esc(c.mint))+'</p><div class="actions">'+ext("https://pump.fun/coin/"+c.mint,"View on pump.fun","btn black")+txLink(c.signature)+'<button class="btn cream" data-payout="'+esc(c.signature)+'">Check & distribute fees</button></div><p role="status"></p><details><summary>Verified fee split</summary>'+c.recipients.map(r=>'<div class="record"><div>'+ext("https://api.github.com/user/"+r.id,"GitHub ID "+r.id)+(r.id==="301593180"?" · AI":"")+'<br><small class="break">'+acct(r.address)+'</small></div><b>'+r.shareBps/100+'%</b></div>').join("")+'</details>');
}
const coinArtwork=new Map();
const coinMoney=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",notation:"compact",maximumFractionDigits:2});
function marketUSD(value){
  if(!Number.isFinite(value)||value<0)return "Unavailable";
  return value>0&&value<0.01?"<$0.01":coinMoney.format(value);
}
function mediaURL(raw){
  try{
    if(typeof raw!=="string"||raw.length>1500)return "";
    const url=new URL(raw.replace(/^ipfs:\/\/(?:ipfs\/)?/,"https://ipfs.io/ipfs/"));
    const hosts=["arweave.net","ipfs.io","gateway.pinata.cloud","nftstorage.link","dweb.link","cloudflare-ipfs.com","cdn.dexscreener.com","dd.dexscreener.com","ipfs.decentralized-content.com","ipfs.pump.fun","cf-ipfs.com","pump.mypinata.cloud"];
    if(url.protocol==="https:"&&!url.username&&!url.password&&!url.port&&hosts.some(h=>url.hostname===h||url.hostname.endsWith("."+h)))return url.href;
  }catch{}
  return "";
}
async function coinImage(c){
  const url=mediaURL(c.uri);
  if(!url)return "";
  if(!coinArtwork.has(url)){
    const load=async()=>{
      const r=await fetch(url,{credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(7500)});
      if(!r.ok||!mediaURL(r.url)||Number(r.headers.get("content-length"))>131072)return "";
      const reader=r.body.getReader(),text=new TextDecoder();
      let bytes=0,json="";
      for(;;){
        const {done,value}=await reader.read();
        if(done)break;
        bytes+=value.byteLength;
        if(bytes>131072){await reader.cancel();return ""}
        json+=text.decode(value,{stream:true});
      }
      const data=JSON.parse(json+text.decode());
      return mediaURL(data.image);
    };
    coinArtwork.set(url,load().catch(()=>{coinArtwork.delete(url);return ""}));
    if(coinArtwork.size>120)coinArtwork.delete(coinArtwork.keys().next().value);
  }
  return coinArtwork.get(url);
}
async function fillArt(box,c){
  const src=await coinImage(c);
  if(!box.isConnected)return;
  const paths=[...new Set([src,mediaURL(c.image)].filter(Boolean))];
  for(const path of paths){
    const img=new Image(54,54);
    img.alt=c.symbol+" token artwork";
    img.referrerPolicy="no-referrer";img.decoding="async";img.src=path;
    try{await img.decode()}catch{continue}
    if(box.isConnected&&img.naturalWidth&&img.naturalHeight){
      box.replaceChildren(img); box.title="Token artwork";box.removeAttribute("aria-label");
    }
    break;
  }
}
function coinLogo(c){
  const p=projects.find(p=>p.name.toLowerCase()===c.repo.toLowerCase());
  const hasRepo=p&&avatars[p.owner];
  const desc=hasRepo?"GitHub avatar for "+c.repo:"Token initials";
  const art=hasRepo?avatar(p)+'<span class="repoMark">'+gitLogo+'</span>':esc(Array.from(c.symbol).slice(0,2).join("").toUpperCase());
  return `<span class="coinArt" title="${esc(desc)}" aria-label="${esc(desc)}">${art}</span>`;
}
function coinTile(c,period){
  const mint=esc(c.mint),sig=esc(c.signature);
  return `<article class="coinTile" data-mint="${mint}">
    <div class="coinHeading">
      ${coinLogo(c)}
      <div><h3 title="${esc(c.name)}">${esc(c.name)}</h3><b>$${esc(c.symbol)}</b></div>
      <button class="copyMint" data-copy="${mint}" title="Copy mint · ${mint}" aria-label="Copy mint for ${esc(c.symbol)}">${icon("copy",16)}</button>
    </div>
    <a class="coinRepo" href="https://github.com/${esc(c.repo)}/issues/${esc(c.issue)}" target="_blank" rel="noopener noreferrer" title="${esc(c.repo)} #${esc(c.issue)}">${gitLogo}<span>${esc(c.repo)}</span><b>#${esc(c.issue)}</b></a>
    <div class="coinFacts">${coinFacts(c,period)}</div>
    <div class="coinFoot">${ext("https://pump.fun/coin/"+mint,"pump.fun","coinTrade")}<button type="button" class="coinMore" aria-expanded="false" aria-controls="receipt-${sig}">Details ${icon("chevron-down",15)}</button></div>
    <div id="receipt-${sig}" class="coinReceipt" hidden>
      <small>Finalized · ${day(c.created)}<br>Slot ${Number(c.slot).toLocaleString("en-US")}</small>
      <div class="break">${ext("https://solscan.io/token/"+mint,mint)}</div>
      <div>${txLink(sig)}</div>
      <h4>Verified fee split</h4>
      ${c.recipients.map(r=>`<div class="coinShare">${ext("https://api.github.com/user/"+r.id,(r.id==="301593180"?"AI · ":"")+"ID "+esc(r.id))}<strong>${r.shareBps/100}%</strong><small class="break">${acct(r.address)}</small></div>`).join("")}
      <div><button type="button" class="btn cream" data-payout="${sig}">Check & distribute fees</button></div><p role="status"></p>
    </div>
  </article>`;
}
function coinFacts(c,period){
  const fresh=Date.now()-Date.parse(c.observed)<90000;
  if(fresh&&(Number.isFinite(c.marketCap)||Number.isFinite(c.volume?.[period])))return `<div><small>Market cap</small><b>${marketUSD(c.marketCap)}</b></div><div><small>${period} volume</small><b>${marketUSD(c.volume?.[period])}</b></div>`;
  return `<div><small>Launched</small><b>${day(c.created)}</b></div><div><small>Devs / AI</small><b>80% / 20%</b></div>`;
}
function wireTiles(rows){
  for(const tile of $$("#coins .coinTile, #matching .coinTile")){
    const c=rows.find(r=>r.mint===tile.dataset.mint);
    if(!c)continue;
    fillArt(tile.querySelector(".coinArt"),c);
    const btn=tile.querySelector(".coinMore"),more=tile.querySelector(".coinReceipt");
    btn.onclick=()=>{more.hidden=!more.hidden;btn.setAttribute("aria-expanded",String(!more.hidden))};
  }
}
async function markets(rows){
 for(let offset=0;offset<rows.length;offset+=30){
  const batch=rows.slice(offset,offset+30);
  const r=await fetch("https://api.dexscreener.com/tokens/v1/solana/"+batch.map(x=>x.mint).join(","),{cache:'no-store',signal:AbortSignal.timeout(9000)});
  if(!r.ok)throw Error("Market feed unavailable.");
  const pairs=await r.json();
  for(const c of batch){
   const best=pairs.filter(p=>p.chainId==='solana'&&p.baseToken?.address===c.mint&&["So11111111111111111111111111111111111111112","EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"].includes(p.quoteToken?.address)).sort((a,b)=>Number(b.volume?.h24||0)-Number(a.volume?.h24||0))[0];
   delete c.volume;delete c.observed;delete c.marketCap;delete c.image;
   if(best){c.marketCap=best.marketCap;c.image=best.info?.imageUrl;c.observed=new Date().toISOString();c.volume={"24h":best.volume?.h24,"1h":best.volume?.h1,"5m":best.volume?.m5}}
  }
 }
}
function syncBoard(coins,render,redraw){
 const note=$("#chainStatus"),market=$("#marketStatus"),more=$("#older"),btn=$("#refreshChain");
 let cursor=null,busy=false,version=0;
 async function prices(id){
   const snapshot=coins.map(c=>({...c}));
   try{
     await markets(snapshot);
     if(version!==id)return;
     for(const c of coins){
       const data=snapshot.find(x=>x.mint===c.mint);
       if(data)Object.assign(c,{volume:data.volume,marketCap:data.marketCap,observed:data.observed,image:data.image});
     }
     market.textContent=coins.some(c=>c.observed)?"USD · Dexscreener":"";
   }catch{
     if(version!==id)return;
     for(const c of coins){delete c.observed}
     market.textContent="Market feed unavailable";
   }
   if(version!==id)return;
   if(route==="trending")return;
   for(const el of $$("#coins .coinTile")){
     const c=coins.find(x=>x.mint===el.dataset.mint);
     if(!c)continue;
     el.querySelector(".coinFacts").innerHTML=coinFacts(c,"24h");
     if(c.image&&!el.querySelector(".coinArt img:not(.avatar)"))fillArt(el.querySelector(".coinArt"),c);
   }
 }
 async function refresh(older=false){
   if(busy)return;
   const id=++version,oldCount=coins.length;
   busy=more.disabled=btn.disabled=true;
   note.textContent="Checking finalized Solana launches…";
   try{
     const net=await network(),page=await net.board(older?cursor:null);
     const rows=older?[...coins]:[];
     for(const r of page.records)if(!rows.some(c=>c.mint===r.mint))rows.push(r);
     coins.splice(0,coins.length,...rows);
     cursor=page.before;
     market.textContent="";
     if(!coins.length&&page.failed)throw Error("Receipts unavailable. Please retry.");
     if(route==="trending"&&coins.length)await prices(id);
     note.textContent="Finalized · "+coins.length+" verified"+(cursor?" so far":"")+" · "+new Date().toISOString().slice(11,19)+" UTC"+(page.failed?" · "+page.failed+" unavailable. Retry.":"");
     render(older,!!cursor,oldCount);
     if(route!=="trending"&&coins.length)void prices(id);
   }catch(e){note.textContent="Live check unavailable. "+scanError(e);if(!coins.length)$("#coins").innerHTML=blank("Could not verify launches","Retry the mainnet lookup. An unavailable feed does not mean zero launches.")}
   finally{busy=more.disabled=btn.disabled=false}
 }
 btn.onclick=()=>refresh();more.onclick=()=>refresh(true);
 refresh();
 setInterval(async()=>{
   if(document.hidden||busy||!coins.length)return;
   const id=++version;
   await prices(id);
   if(id===version&&route==="trending"&&!$("#coins .coinMore[aria-expanded=true]"))redraw();
 },60000);
}
function receiptTools(){
 const target=$("#receiptTools");
 if(!target)return;
 const rows=get("receipts",[]);
 target.innerHTML=panel("Verify a launch",'<form id="checkReceipt">'+input("signature","Solana transaction signature","Paste a launch signature",params.get("sig"),"required")+'<button class="btn black">Verify on mainnet</button></form><div id="verified" role="status"></div>')+ (rows.length?panel("Submitted on this device",rows.map(r=>'<div class="record"><div>'+esc(r.kind==='rejected'?'Preflight rejected':r.kind==='rewards'?'Reward accounts':r.kind==='setup'?'Lookup table':r.kind==='distribution'?'Distribution':'Launch')+' · '+day(r.at)+'<br>'+txLink(r.sig)+'</div>'+(r.kind!=='submitted'?'':a('launches?sig='+enc(r.sig),'Check status','inline'))+'</div>').join('')):'');
 $("#checkReceipt").onsubmit=async e=>{
   e.preventDefault();const el=$("#verified"),sig=$("#signature").value.trim();
   el.textContent="Verifying…";
   try{
    const net=await network(),row=rows.find(r=>r.sig===sig);
    if(row){
      for(let attempt=0;attempt<12;attempt++){
        const state=row.kind==="rejected"?"preflight rejected":await net.status(sig,row.height);
        if($("#signature").value.trim()!==sig)return;
        if(state==="finalized")break;
        el.textContent="Transaction status: "+state+". Check the explorer before retrying.";
        if(!["confirming","pending"].includes(state)||attempt===11)return;
        await new Promise(r=>setTimeout(r,2400));
      }
    }
    const result=await net.verify(sig);
    if($("#signature").value.trim()!==sig)return;
    el.innerHTML=result?receiptCard(result):'<p>No matching successful Todozzy launch with locked shares.</p>';
    if(result)fillArt(el.querySelector(".coinArt"),result);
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
     if(!matching.isConnected)return;
     const matches=page.records.filter(c=>c.recipients.some(r=>r.id===u.id));
     for(const c of matches){matching.insertAdjacentHTML('beforeend',coinTile(c,"24h"));count++}
     wireTiles(matches);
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
   await net.execute(context,w,(kind,signature,height)=>{
     saveSubmission(kind==='rejected'?'rejected':'distribution',signature,height,record.mint, String(context.payer));
     if(kind==='rejected')return;
     output.innerHTML="Submitted · "+txLink(signature);
   },sim=>new Promise(resolve=>{
      dialog("Distribute creator fees",'<p class="break">Mint · '+esc(record.mint)+'</p><p>Move up to '+total+' to the locked Pump accounts. Your wallet pays the network costs. This does not withdraw anyone’s rewards.</p>'+record.recipients.map(r=>'<div class="record"><div class="break">'+acct(r.address)+'</div><b>'+r.shareBps/100+'%</b></div>').join('')+'<p>Simulated debit · '+sol(sim.cost)+'</p><button class="btn black" id="signFees">Review in wallet</button>');
      $("#modal").addEventListener("close",()=>resolve(false),{once:true});
      $("#signFees").onclick=()=>{resolve(provider===w);$("#modal").close()};
   })).then(signature=>{output.innerHTML="Confirmed · "+txLink(signature)});
 }catch(err){output.textContent=scanError(err)}
 finally{b.disabled=false}
});
