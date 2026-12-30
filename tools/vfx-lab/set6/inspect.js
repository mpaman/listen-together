import {FITS} from '/people-catalog.js';
import {WARDROBE_WINGS} from '/wing-options.js';
import {stage} from './stage.js';
import {demo,keys} from './catalog.js';
const canvas=document.querySelector('canvas');
const theater=stage(canvas);
const shots=['side','high','low'];
async function sheet(job){
  const {counter,theme,w,h,quick,gear,first,sex}=job;
  const outfits=first===undefined?['bow','staff','sword','hammer','dagger']:FITS.slice(first,first+8).map(fit=>fit.id);
  const run=demo(job.key,counter);
  theater.resize(w,h);
  theater.theme(theme);
  await theater.load(run);
  const responses={
    blooddoll:[.53,.91,1.21,1.86,2.56,2.94,3.14,3.61],
    bloodtrail:[.18,.65,1.2,2.68,2.93,3.05,3.31],
    furnace:[.32,2.33,3.68,4.29,4.63,4.97,5.66],
    timeloop:[.45,2.36,3.44,4.32,4.76,5.19,5.44,5.93],
    windstag:[.36,.81,1.69,2.44,2.86,3.89,4.13,4.62],
  };
  const times=quick?[run.meta.still]:(counter&&responses[job.key])||run.meta.beats.map(b=>b[0]);
  const surface=document.createElement('canvas');
  const ctx=surface.getContext('2d');
  surface.width=w*(gear?WARDROBE_WINGS.length+1:times.length);surface.height=h*(gear?outfits.length:3);
  const stats=[];
  function snap(time,row,col,label){
    const res=theater.draw(time);
    ctx.drawImage(canvas,col*w,row*h);
    ctx.fillStyle='#121113ca';ctx.fillRect(col*w,row*h,116,20);
    ctx.fillStyle='white';ctx.font='13px sans-serif';ctx.fillText(label,col*w+4,row*h+15);
    stats.push([res.pieces,res.calls]);
  }
  if(gear){
    theater.camera('gear');
    for(const [row,name] of outfits.entries()){
      for(let wing=0;wing<=WARDROBE_WINGS.length;wing++){
        const arena=first===undefined;
        await theater.costume(arena?name:null,wing,arena?0:first+row,sex);
        snap(job.at,row,wing,name+' '+wing);
      }
    }
  }else for(const [row,view] of shots.entries()){
    theater.camera(view);
    for(const [col,at] of times.entries())snap(at,row,col,run.key+' '+at.toFixed(2));
  }
  return {url:surface.toDataURL('image/jpeg',.93),stats};
}
window.sheets={sheet,keys,count:FITS.length};
document.querySelector('#note').textContent='';
