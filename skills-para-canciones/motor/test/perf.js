const {chromium}=require('playwright'); const http=require('http'); const fs=require('fs'); const path=require('path');
const root=path.resolve(__dirname,'..');
const mime={'.js':'text/javascript','.html':'text/html','.woff2':'font/woff2','.json':'application/json','.png':'image/png'};
const srv=http.createServer((q,res)=>{const p=path.join(root,decodeURIComponent(q.url.split('?')[0]));fs.readFile(p,(e,d)=>{if(e){res.writeHead(404);res.end();return;}res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream'});res.end(d);});}).listen(8765);
(async()=>{
 const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const p=await b.newPage({viewport:{width:1080,height:1920}});
 p.on('console',m=>console.log('PAGE',m.text()));
 await p.goto('http://localhost:8765/test/perf.html'); await p.waitForFunction('window.ready===true');
 console.log(await p.evaluate(()=>{const gl=document.querySelector('canvas').getContext('webgl2');const e=gl.getExtension('WEBGL_debug_renderer_info');return gl.getParameter(e?e.UNMASKED_RENDERER_WEBGL:gl.RENDERER)}));
 for(const comp of [false,true]){ let tt=[]; for(let i=0;i<4;i++){tt.push(await p.evaluate(([t,c])=>window.renderFrame(t,c),[i*0.1,comp]));} console.log('comp',comp,JSON.stringify(tt)); }
 // transfer test
 let t0=Date.now(); const b64=await p.evaluate(()=>{const c=document.querySelector('canvas');return c.toDataURL('image/png').length}); console.log('png dataurl len',b64,'ms',Date.now()-t0);
 t0=Date.now(); const raw=await p.evaluate(()=>{const W=1080,H=1920;const gl=document.querySelector('canvas').getContext('webgl2');const buf=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,buf);let s='';const CH=0x8000;for(let i=0;i<buf.length;i+=CH)s+=String.fromCharCode.apply(null,buf.subarray(i,i+CH));return btoa(s).length}); console.log('raw b64 len',raw,'ms',Date.now()-t0);
 await b.close(); srv.close();
})();
