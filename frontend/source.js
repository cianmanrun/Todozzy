function sourceTools(p,task,put){
 const box=$("#sourceTools");
 box.innerHTML='<summary>Inspect a repository file & test a patch</summary><p>Read public text at a pinned commit. No source is sent to AI until you review a run.</p>'+input("filePath","Repository file path","README.md","README.md", 'maxlength="260"')+'<button type="button" class="btn mini" id="fetchSource">Load source</button><div id="sourceOutput" role="status"></div>';
 const field=$("#filePath"),out=$("#sourceOutput");
 let revision=0;
 field.oninput=()=>{revision++;out.replaceChildren();delete task.source};
 $("#fetchSource").onclick=async()=>{
   const path=field.value.trim(),ticket=++revision;
   out.textContent="Reading the latest commit…";
   try{
    if(!path||path.split("/").some(k=>!k||k==="."||k==="..")||/[\\\x00-\x1f]/.test(path))throw Error("Enter a file path relative to this repository.");
    const encoded=path.split("/").map(enc).join("/");
    const [head]=await github(p.name+"/commits?per_page=1");
    const file=await github(p.name+"/contents/"+encoded+"?ref="+head.sha);
    if(ticket!==revision)return;
    if(file.type!=="file"||file.encoding!=="base64"||!file.content||file.size>120000)throw Error("Choose a text file smaller than 120 KB.");
    const text=new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(atob(file.content),c=>c.charCodeAt(0)));
    if(text.includes("\0"))throw Error("Binary content cannot be reviewed.");
    task.source={path,commit:head.sha,blob:file.sha};
    out.innerHTML='<p class="break">'+ext(gh(p)+"/blob/"+head.sha+"/"+encoded,esc(path)+" · "+esc(head.sha.slice(0,10)))+'</p><pre class="agentText"></pre><button type="button" class="btn cream" id="sourceContext">Use in Builder</button>'+textArea("patchText","Proposed unified diff","",'maxlength="40000"')+'<div class="actions"><button id="builderPatch" class="inline">Use Builder draft</button><button class="btn black" id="testPatch">Check patch</button></div><div role="status" id="patchFeedback"></div>';
    out.querySelector("pre").textContent=text;
    $("#sourceContext").onclick=()=>{$('[data-job="1"]').click();put(path+" @ "+head.sha+"\n"+text)};
    const value=$("#patchText"),feedback=$("#patchFeedback");
    value.oninput=()=>{feedback.replaceChildren();delete task.source.applies};
    $("#builderPatch").onclick=()=>{
      const draft=task.drafts?.Builder?.text;
      if(!draft)return toast("Run Builder or import a draft first.");
      value.value=draft;value.oninput();
    };
    $("#testPatch").onclick=async()=>{
     try{
       const {testPatch}=await import("./chain/patch.js");
       const result=testPatch(text,path,value.value);
       if(!value.isConnected)return;
       task.source.applies=true;
       feedback.innerHTML='<p class="note">Applies to this commit. No code was executed. Run the project tests separately.</p><pre class="agentText"></pre><div class="actions"><button id="saveDiff" class="btn cream">Download patch</button><button id="toReviewer" class="inline">Review this change</button></div>';
       feedback.querySelector("pre").textContent=result.next;
       $("#toReviewer").onclick=()=>reviewExcerpt(result.text);
       $("#saveDiff").onclick=()=>{
        const a=document.createElement("a");a.download="todozzy-"+task.issue+".patch";
        a.href=URL.createObjectURL(new Blob([result.text],{type:"text/plain"}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
       };
     }catch(e){feedback.textContent=e.message}
    };
   }catch(e){if(ticket===revision)out.textContent=e.message}
 };
}
function invitation(){
 const el=$("#invitation");
 if(!el)return;
 el.innerHTML=panel("Prepare an invitation",'<form id="inviteForm">'+input("inviteSig","Finalized launch signature","Solana transaction signature","","required")+input("inviteUser","GitHub recipient","@username","","required")+'<button class="btn black">Verify recipient</button><div role="status" id="inviteResult"></div></form>');
 $("#inviteForm").onsubmit=async e=>{
  e.preventDefault();const out=$("#inviteResult");
  out.textContent="Checking launch and identity…";
  try{
    const n=await network(),u=await n.identity($("#inviteUser").value.trim().replace(/^@/,"")),r=await n.verify($("#inviteSig").value.trim());
    const share=r?.recipients.find(p=>p.id===u.id&&p.id!==n.operator);
    if(!share)throw Error("No verified developer share for this user and receipt.");
    const subject="Community funding for "+r.repo+" #"+r.issue;
    const body="Hi @"+u.user+",\n\nA community coin references https://github.com/"+r.repo+"/issues/"+r.issue+". Its verified creator fee allocation assigns "+share.shareBps/100+"% to your GitHub ID "+u.id+". This does not imply your endorsement or guarantee income.\n\nMint: "+r.mint+"\nReceipt: https://solscan.io/tx/"+r.signature+"\nVerify independently on pump.fun. No purchase, private key or reply is required. Please let me know if this is incorrect or you prefer no further contact.";
    out.innerHTML='<pre class="agentText">'+esc(body)+'</pre><p>Use only a published business address. Review and send in your email app. No address is stored.</p><div class="actions"><a class="btn black" href="mailto:?subject='+enc(subject)+'&body='+enc(body)+'">Open mail app</a><button type="button" class="btn cream" data-copy="'+esc(body)+'">Copy draft</button></div>';
  }catch(e){out.textContent=scanError(e)}
 };
}
function monitorIssues(){
 const policy=get("search",get("agent",{})),q=String(policy.task||"").trim().toLowerCase();
 const saved=get("rooms",{}),stars=get("stars",[]);
 const names=new Set(projects.map(p=>p.name));
 const tasks=new Map();
 for(const r of Object.values(saved))if(names.has(r.repo)&&/^\d+$/.test(r.issue))tasks.set(r.repo+"#"+r.issue,{repo:r.repo,num:r.issue,title:r.task,pinned:true});
 for(const p of projects){
  if(!stars.includes(p.name)&&((policy.group&&policy.group!==modes[0]&&policy.group!==p.group)||p.stars<Number(policy.min||0)||(policy.max&&p.stars>Number(policy.max))))continue;
  for(const i of p.issues){
    const key=p.name+"#"+i.num;
    if(i.listing||tasks.has(key)||(!stars.includes(p.name)&&![p.name,p.desc,i.title,...(i.labels||[])].join(" ").toLowerCase().includes(q)))continue;
    tasks.set(key,{repo:p.name,num:i.num,title:i.title,updated:i.updated,pinned:stars.includes(p.name)});
  }
 }
 const rows=[...tasks.values()].sort((a,b)=>Number(b.pinned)-Number(a.pinned)||Date.parse(b.updated||0)-Date.parse(a.updated||0));
 const seen=get("monitor",{}),total=Math.ceil(rows.length/4);
 $("#main").innerHTML=intro("Agents · Issue watch","Watch the work.","Track status and comment changes on GitHub. Open a change in the AI workbench to review it before running a model.",cta("agents/research","Edit research filters","search")+cta("rooms","Your rooms","folder-git-2","cream"))+
 wrap('<div class="columns"><div>'+panel("Watch queue",'<div class="row"><span id="range"></span><button id="poll" class="btn black">Check now</button></div><div id="issueQueue"></div><div class="actions"><button class="btn mini" id="prevBatch">Previous</button><button class="btn mini" id="nextBatch">Next</button></div>')+'</div><aside>'+panel("Automatic checks",'<p>Check up to four visible issues every five minutes while this tab is active. Saved rooms and starred projects come first. GitHub rate limits apply.</p><button class="btn cream" id="startWatch">Start watching</button><p id="watchState" role="status">Paused</p>')+panel("Activity log",'<div id="issueLog"></div>')+'</aside></div>');
 let offset=0,timer,busy=false;
 const events=get("watchLog",[]);
 const render=()=>{
   $("#range").textContent=rows.length+" issues · "+(total?offset+1:0)+" / "+total;
   $("#prevBatch").disabled=busy||offset===0;
   $("#nextBatch").disabled=busy||offset+1>=total;
   $("#poll").disabled=busy||!total;
   $("#startWatch").disabled=!total;
   $("#issueQueue").innerHTML=rows.slice(offset*4,offset*4+4).map(r=>{
    const key=r.repo+"#"+r.num,record=seen[key];
    return '<div class="record"><div><small>'+ext("https://github.com/"+r.repo+"/issues/"+r.num,esc(key))+'</small><h3>'+esc(record?.title||r.title)+'</h3><p>'+esc(r.error||(record?record.state+" · "+record.comments+" comments · checked "+record.time:"Awaiting first check"))+'</p>'+a("workbench?repo="+enc(r.repo)+"&issue="+r.num,"Review in AI workbench","inline")+'</div></div>';
   }).join("")||"<p>Change your research filters or save a project room to watch an issue.</p>";
   $("#issueLog").innerHTML=events.map(v=>'<div class="record"><div class="break"><b>'+esc(v.key)+'</b><p>'+esc(v.change)+'</p><small>'+esc(v.time)+'</small></div></div>').join("")||"<p>Changes after the first check will appear here. The last 20 are stored on this device.</p>";
 };
 const pause=()=>{clearInterval(timer);timer=null;$("#startWatch").textContent="Start watching";$("#watchState").textContent="Paused"};
 async function check(){
   if(busy||!total)return;
   busy=true;render();$("#watchState").textContent="Reading GitHub…";
   let failed=0;
   try{
    await Promise.all(rows.slice(offset*4,offset*4+4).map(async r=>{
     try{
      const i=await github(r.repo+"/issues/"+r.num);
      if(i.pull_request)throw Error("This item is a pull request.");
      const key=r.repo+"#"+r.num,old=seen[key],time=new Date().toISOString().slice(0,19).replace('T',' ')+" UTC";
      if(old&&old.updated!==i.updated_at)events.unshift({key,change:old.state+" → "+i.state+" · "+old.comments+" → "+i.comments+" comments",time});
      seen[key]={title:i.title,state:i.state,updated:i.updated_at,comments:i.comments,time};delete r.error;
     }catch(e){
        failed++;
        const project=projects.find(p=>p.name===r.repo);
        const snapshot=project?.issues.find(i=>String(i.num)===String(r.num));
        r.error=e.message+" "+(snapshot?"Directory snapshot · "+new Date(project.retainedAt||catalog.checked).toISOString().slice(0,16).replace('T',' ')+" UTC · "+snapshot.comments+" comments.":"Open GitHub for current status.");
     }
    }));
    events.splice(20);save("watchLog",events);save("monitor",seen);
    if(failed)pause();
    $("#watchState").textContent=failed?failed+" live checks unavailable. Showing dated records where available.":timer?"Watching current page · 5 min":"Check complete · paused";
   }finally{busy=false;render()}
 }
 $("#poll").onclick=check;
 $("#prevBatch").onclick=()=>{offset--;render()};
 $("#nextBatch").onclick=()=>{offset++;render()};
 $("#startWatch").onclick=()=>{if(timer)return pause();timer=setInterval(()=>{if(!document.hidden)check()},300000);$("#startWatch").textContent="Stop watching";check()};
 render();
}
