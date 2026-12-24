import "./shim.js";
import "@dha-team/arbundles/bundle";
import { ed25519 } from "@noble/curves/ed25519";
import { PublicKey } from "@solana/web3.js";
async function upload(wallet, data, type, minimal=false) {
  const signer = {
    signatureType: 4,
    ownerLength: 32,
    signatureLength: 64,
    publicKey: new PublicKey(wallet.publicKey.toString()).toBuffer(),
    async sign(bytes) {
      const message=Buffer.from(Buffer.from(bytes).toString("hex"));
      const result=await wallet.signMessage(message,"utf8");
      const signed = Array.isArray(result) ? result[0] : result;
      const signature=signed.signature||signed;
      if(!ed25519.verify(signature,message,signer.publicKey))throw Error("Artwork signature does not match the selected wallet.");
      return signature;
    },
  };
  const { createData } = globalThis.arbundles;
  const item = createData(data, signer, {
    tags: [
      { name: "Content-Type", value: type },
      ...(minimal ? [] : [{ name: "App-Name", value: "Todozzy" }]),
    ],
  });
  await item.sign(signer);
  if(!signer.publicKey.equals(new PublicKey(String(wallet.publicKey)).toBuffer()))throw Error("Wallet changed. Upload stopped.");
  const r = await fetch("https://turbo.ardrive.io/tx/solana", {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: item.getRaw(),
    signal: AbortSignal.timeout(40000),
  });
  if(r.status===402||r.status===429)throw Error("Storage quota unavailable. Supply an existing public metadata URL or retry later.");
  if (!r.ok)
    throw Error(
      "Arweave upload returned HTTP " +
        r.status +
        ". Retry or use existing metadata.",
    );
  const receipt = await r.json();
  if (receipt.id !== item.id)
    throw Error("Storage receipt did not match the signed file.");
  return "https://arweave.net/" + item.id;
}
export async function publish(wallet, draft, art, progress) {
  if (!wallet.signMessage)
    throw Error(
      "This wallet cannot sign storage messages. Use existing metadata or another wallet.",
    );
  if(draft.textOnly==="yes"){
    if(art || draft.social || draft.website || draft.x || draft.telegram)throw Error("Remove artwork and social links for a text-only launch.");
    const json=JSON.stringify({name:draft.name,symbol:draft.symbol,description:draft.description});
    progress("Sign one permanent upload of the token name, symbol and description.");
    return upload(wallet,new TextEncoder().encode(json),"application/json",true);
  }
  progress("Confirm the artwork storage message in your wallet.");
  const image = await upload(
    wallet,
    new Uint8Array(await art.arrayBuffer()),
    art.type,
  );
  const metadata = {
    name: draft.name,
    symbol: draft.symbol,
    description: draft.description,
    image,
    showName: true,
    todozzy: {repository:draft.repo,issue:Number(draft.issue),milestone:draft.mission,acceptance:draft.test},
    createdOn: location.origin + location.pathname,
    website: draft.website || undefined,
    twitter: draft.x || undefined,
    telegram: draft.telegram || undefined,
  };
  progress("Confirm the metadata storage message in your wallet.");
  return await upload(
    wallet,
    new TextEncoder().encode(JSON.stringify(metadata)),
    "application/json",
  );
}
