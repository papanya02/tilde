import type { Command } from "../shell/ExecutionContext";

function digest(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLength = bytes.length * 8;
  const length = Math.ceil((bytes.length + 9) / 64) * 64;
  const data = new Uint8Array(length);
  data.set(bytes); data[bytes.length] = 0x80;
  const view = new DataView(data.buffer);
  view.setUint32(length - 8, bitLength >>> 0, true);
  view.setUint32(length - 4, Math.floor(bitLength / 0x100000000), true);
  const shifts = [7,12,17,22,5,9,14,20,4,11,16,23,6,10,15,21];
  const constants = Array.from({length:64}, (_,i) => Math.floor(Math.abs(Math.sin(i+1))*0x100000000) >>> 0);
  let a0=0x67452301,b0=0xefcdab89,c0=0x98badcfe,d0=0x10325476;
  for(let offset=0;offset<length;offset+=64){
    const words=Array.from({length:16},(_,i)=>view.getUint32(offset+i*4,true));
    let a=a0,b=b0,c=c0,d=d0;
    for(let i=0;i<64;i++){
      let f:number,g:number,s:number;
      if(i<16){f=(b&c)|(~b&d);g=i;s=shifts[i%4];}
      else if(i<32){f=(d&b)|(~d&c);g=(5*i+1)%16;s=shifts[4+i%4];}
      else if(i<48){f=b^c^d;g=(3*i+5)%16;s=shifts[8+i%4];}
      else{f=c^(b|~d);g=(7*i)%16;s=shifts[12+i%4];}
      const sum=(a+f+constants[i]+words[g])>>>0;
      const rotated=((sum<<s)|(sum>>>(32-s)))>>>0;
      const next=(b+rotated)>>>0;
      a=d;d=c;c=b;b=next;
    }
    a0=(a0+a)>>>0;b0=(b0+b)>>>0;c0=(c0+c)>>>0;d0=(d0+d)>>>0;
  }
  return [a0,b0,c0,d0].map(word=>[0,8,16,24].map(shift=>((word>>>shift)&255).toString(16).padStart(2,"0")).join("")).join("");
}

export const md5sum: Command = {
  name: "md5sum",
  usage: "md5sum [file ...]",
  description: "Compute MD5 checksums for files or standard input.",
  run(ctx,args) {
    const files=args.length?args:["-"]; let stdout="",stderr="";
    for(const file of files){
      let input:string;
      if(file==="-") input=ctx.stdin;
      else {
        try { const read=ctx.vfs.readFile(file,ctx.identity,ctx.shell.cwd,ctx.shell.home); ctx.emit({type:"file-read",path:read.path}); input=read.node.content; }
        catch { stderr+=`md5sum: ${file}: No such file or directory\n`; continue; }
      }
      stdout+=digest(input)+"  "+file+"\n";
    }
    return {stdout,stderr,code:stderr?1:0};
  },
};
