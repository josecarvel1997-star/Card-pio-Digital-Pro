import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
const root=process.cwd();
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp'};
const server=createServer(async(req,res)=>{try{const path=decodeURIComponent(new URL(req.url||'/', 'http://localhost').pathname);const rel=path==='/'?'index.html':path.replace(/^\/+/, '');const file=resolve(root,rel);if(file!==root&&!file.startsWith(root+sep))throw new Error('not found');const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(data)}catch{res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});res.end('Página não encontrada.')}});
const port=Number(process.env.PORT||3100);server.listen(port,'127.0.0.1',()=>console.log(`Protótipo Cardápio Digital Pro: http://127.0.0.1:${port}`));
