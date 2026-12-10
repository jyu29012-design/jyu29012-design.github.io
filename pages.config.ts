import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFile, mkdir, copyFile, writeFile } from 'node:fs/promises';
export default defineConfig({plugins:[react(),{name:'portfolio-pages-routes',async closeBundle(){
 const data=JSON.parse(await readFile('public/portfolio-content.json','utf8'));
 for(const route of ['portfolio',...data.projects.map((p:any)=>'portfolio/'+p.id)]){await mkdir('dist/'+route,{recursive:true});await copyFile('dist/index.html','dist/'+route+'/index.html')}
 await copyFile('dist/index.html','dist/404.html');await writeFile('dist/.nojekyll','');
}}],build:{outDir:'dist',emptyOutDir:true}});
