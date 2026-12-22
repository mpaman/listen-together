import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {dirname,resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const read=p=>readFileSync(resolve(root,p),'utf8');
const modules=new Map();
function add(id,from) {
  const path=id==='three'?'node_modules/three/build/three.module.js':
    id.startsWith('three/addons/')?id.replace('three/addons/','node_modules/three/examples/jsm/'):
    relative(root,resolve(root,dirname(from),id)).replaceAll('\\','/');
  if(!modules.has(path)) {
    modules.set(path,'');
    modules.set(path,rewrite(read(path),path));
  }
  return 'kit/'+path;
}
function rewrite(source,path) {
  return source.replace(/^(\s*(?:import|export)\s+[^;'"]*?\sfrom\s*)['"]([^'"]+)['"]/gm,
    (_,prefix,id)=>prefix+JSON.stringify(add(id,path)));
}
const wardrobe=process.argv.includes('--wardrobe');
const source=wardrobe?'public/wardrobe.html':'public/motion-check.html';
const template=read(source);
const main=rewrite(template.split('<script type="module">')[1].split('</script>')[0],source);
const three=add('three',source);
const imports=Object.fromEntries([...modules].map(([name,source])=>['kit/'+name,'data:text/javascript;base64,'+Buffer.from(source).toString('base64')]));
const mika='/models/Mika-Motion.glb';
const urls=wardrobe?{}:{[mika]:'data:model/gltf-binary;base64,'+readFileSync(resolve(root,'public'+mika)).toString('base64')};
for(const folder of ['characters','weapons']) {
  const directory='/models/kaykit/'+folder+'/';
  for(const name of readdirSync(resolve(root,'public'+directory))) {
    if(wardrobe && name!=='Knight.glb' && !name.endsWith('.png')) continue;
    const mime=name.endsWith('.png')?'image/png':name.endsWith('.gltf')?'model/gltf+json':'application/octet-stream';
    urls[directory+name]='data:'+mime+';base64,'+readFileSync(resolve(root,'public'+directory+name)).toString('base64');
  }
}
const html=template.split('<script type="importmap">')[0]+
  '<!-- '+read('node_modules/three/LICENSE')+'\nKayKit Adventurers by Kay Lousberg (CC0) -->\n'+
  '<script type="importmap">'+JSON.stringify({imports})+'</script><body><script type="module">\n'+
  'import {DefaultLoadingManager} from "'+three+'";\nconst assets='+JSON.stringify(urls)+';\n'+
  'DefaultLoadingManager.setURLModifier(url=>assets[url] || url);\n'+main+'</script></body></html>';
writeFileSync(resolve(root,wardrobe?'wardrobe-offline.html':'characters-offline.html'),html);
console.log(modules.size,Object.keys(urls).length,html.length);
