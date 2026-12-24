import {applyPatch,parsePatch} from "diff";
export function testPatch(source,path,raw) {
 const text=(raw.match(/```(?:diff|patch)\s*\n([\s\S]*?)\n```/i)?.[1]||raw).trimEnd()+"\n";
 if(text.length>40000||!text.includes("@@ ")||source.length>120000)throw Error("Provide a unified diff of up to 40,000 characters.");
 const patches=parsePatch(text);
 if(patches.length!==1||!patches[0].hunks.length||[patches[0].oldFileName,patches[0].newFileName].some(n=>n?.replace(/^[ab]\//,"")!==path))throw Error("Use one file with matching --- and +++ paths.");
 const next=applyPatch(source,patches[0],{fuzzFactor:0});
 if(next===false||next===source)throw Error("The patch does not change this source cleanly. Check the commit and context lines.");
 return {text,next};
}