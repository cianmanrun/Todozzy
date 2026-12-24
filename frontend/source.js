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