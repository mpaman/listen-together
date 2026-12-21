import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {constants} from 'node:fs';
const pub = fileURLToPath(new URL('../public/',import.meta.url));
const dest = resolve(pub,'models/chibi');
const folder = process.argv[2];
if (!folder) throw Error('Expected source directory');
const files = {};
function valid(bytes) {
  if (bytes.toString('ascii',0,4)!=='glTF' || bytes.readUInt32LE(4)!==2 ||
      bytes.readUInt32LE(8)!==bytes.length) return false;
  const data = JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  return data.meshes?.length && !data.skins?.length &&
    ![...data.buffers,...(data.images || [])].some(item=>item.uri && !item.uri.startsWith('data:'));
}
for (const name of ['Knight','Barbarian','Mage','Rogue','Rogue_Hooded']) {
  const file = name+'.glb';
  const path = resolve(folder,file);
  const target = resolve(dest,file);
  const input = await readFile(path).catch(e=>{if(e.code!=='ENOENT')throw e;});
  const old = await readFile(target).catch(e=>{if(e.code!=='ENOENT')throw e;});
  if (!input && !old) continue;
  if (!valid(input || old)) throw Error('Expected self-contained static GLB 2.0: '+file);
  if (input && old && !input.equals(old)) throw Error('Refusing to overwrite '+file);
  if (!old) {
    await mkdir(dest,{recursive:true});
    await copyFile(path,target,constants.COPYFILE_EXCL);
  }
  files[name]='/models/chibi/'+file;
}
if (!Object.keys(files).length) throw Error('No matching GLB');
await writeFile(resolve(pub,'chibi-files.js'),'export const chibiFiles = Object.freeze('+JSON.stringify(files,null,2)+');\n');
console.log(Object.keys(files));
