import http from 'node:http';
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const root = fileURLToPath(new URL('../', import.meta.url));
const contentFile = path.join(root, 'public/portfolio-content.json');
const origin = 'http://localhost:3001';
async function seed() {
  try { return JSON.parse(await readFile(contentFile, 'utf8')); } catch {}
  const source = await readFile(path.join(root, 'app/portfolio-showcase.tsx'), 'utf8');
  const blocks = source.split('const initialProjects: Project[] = [')[1].split('\n];')[0].split(/\n  \{\n    id: /).slice(1);
  const projects = blocks.map(block => {
    const value = key => block.match(new RegExp(`\\b${key}: "([^"]*)"`))?.[1] ?? '';
    const description = block.match(/description: \(\s*<>([\s\S]*?)<\/>/)?.[1].replace(/<br\s*\/>/g, '\n').replace(/<[^>]*>/g, '').replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&') ?? '';
    const images = [...block.matchAll(/src: "([^"]*)",\s*alt: "([^"]*)",\s*width: (\d+),\s*height: (\d+)/g)].map(m => ({ src:m[1], alt:m[2], width:+m[3], height:+m[4], kind:'image' }));
    const image = value('image');
    return { id:block.match(/^"([^"]*)"/)?.[1], number:value('number'), title:value('title'), indexType:value('indexType'), type:value('type'), year:value('year'), image, alt:value('alt'), width:1920, height:1080, description, images:images.length ? images : [{src:image, alt:value('alt'), width:1920, height:1080, kind:'image'}] };
  });
  return { layout:{'--portfolio-left-width':'30%','--portfolio-text-size':'14px','--portfolio-gap':'10px','--portfolio-media-ratio':'16 / 10'}, projects };
}
const initial = await seed();
try { await readFile(contentFile); } catch { await writeFile(contentFile, JSON.stringify(initial,null,2)); }
const server = http.createServer(async (req,res) => {
  const url = new URL(req.url, origin);
  const send = (status,body,type='application/json') => { res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(body); };
  try {
    if (req.method === 'GET' && url.pathname === '/') return send(200,await readFile(path.join(root,'scripts/portfolio-editor.html')),'text/html; charset=utf-8');
    if (req.method === 'GET' && url.pathname === '/content') return send(200,await readFile(contentFile));
    if (req.method !== 'POST' || req.headers.origin !== origin) return send(403,'{"error":"Forbidden"}');
    let size=0; const chunks=[];
    for await (const chunk of req) { size+=chunk.length; if(size>50*1024*1024) return send(413,'{"error":"文件超过50MB，请先压缩"}'); chunks.push(chunk); }
    const body=Buffer.concat(chunks);
    if(url.pathname === '/save') {
      const data=JSON.parse(body.toString());
      if(!Array.isArray(data.projects) || !data.projects.length || data.projects.some(p=>!/^[-a-z0-9]+$/.test(p.id) || !p.title || !Array.isArray(p.images))) throw new Error('项目数据不完整');
      if(new Set(data.projects.map(p=>p.id)).size!==data.projects.length) throw new Error('项目ID不能重复');
      await mkdir(path.join(root,'.local-editor/backups'),{recursive:true});
      await copyFile(contentFile,path.join(root,'.local-editor/backups',`${Date.now()}.json`));
      await writeFile(contentFile,JSON.stringify(data,null,2));
      return send(200,'{"ok":true}');
    }
    if(url.pathname === '/upload') {
      const mime=req.headers['content-type']?.split(';')[0];
      const ext={'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp','image/gif':'.gif','video/mp4':'.mp4','video/webm':'.webm'}[mime];
      if(!ext) throw new Error('支持 JPG、PNG、WebP、GIF、MP4、WebM');
      await mkdir(path.join(root,'public/uploads'),{recursive:true});
      const name=randomUUID()+ext;
      await writeFile(path.join(root,'public/uploads',name),body);
      return send(200,JSON.stringify({src:'/uploads/'+name,kind:mime.startsWith('video/')?'video':'image'}));
    }
    send(404,'{}');
  } catch(error) { send(400,JSON.stringify({error:error.message})); }
});
server.listen(3001,'127.0.0.1',()=>console.log('Local portfolio editor: http://localhost:3001 (local files only; no publishing)'));
