// เสียงสังเคราะห์ในเครื่อง ไล่ระดับต่ำ เนื้อเสียง และประกายตามจังหวะเดียวกับภาพ
export function cues(run){
  const events=[];
  const add=(at,key,pitch=1)=>events.push({at,key,pitch});
  const repeat=(at,step,count,key)=>{for(let i=0;i<count;i++)add(at+step*i,key,1+i*.08);};
  const actions={
    furnace(){
      add(.1,'wind');
      for(let t=.5;t<run.stop;t+=.72-.47*t/6){
        add(t,'beat',1+t*.08);add(t,'boil',.7+t*.21);
      }
      add(run.stop,'wind',1.6);add(run.impact,'blast',.68);
      repeat(run.impact+.3,.104,6,'drop');
    },
    seesaw(){add(.4,'blast',.83);add(.56,'stone');add(1.76,'beat');add(1.81,'wind');add(2.34,'blast');add(4.4,'stone');},
    riftgate(){repeat(0,.12,2,'glass');add(.3,'wind');for(const t of [1.05,2.29]){
      add(t,'cut',.51);add(t+.25,'cut',1.28);add(t+.34,'glass',1.23);
    }add(3.88,'glass',.76);},
    flashduel(){
      add(.1,'wind');add(1.32,'beat');add(2.01,'beat');
      if(run.result!=='early')add(run.signal,'bell');
      add(run.strike+.31,'cut');add(run.strike+.32,'blast',1.36);
    },
    bloodtrail(){const n=run.counter?2:12;add(.16,'cut');repeat(.462,.172,n,'drop');
      repeat(2.87,.5/22,n,'drop');add(2.87+n*.5/22+.06,'cut',.72);},
    blooddoll(){add(.8,'wind',1.61);add(.99,'beat');add(1.41,'glass',.51);add(1.74,'bell',.53);
      for(const at of run.counter?[3]:[2.5,3.29,4.65,5.7,6.36]){add(at,'string');add(at,'beat');}},
    stillair(){repeat(.475,.46,5,'string');add(2.69,'tick');repeat(2.99,.07,5,'wind');add(3.27,'cut');},
    windstag(){add(.14,'call');add(.67,'wind');add(2.44,'string');repeat(.57,.21,run.counter?16:25,'hoof');
      if(run.counter)for(const at of [1.67,2.83,3.88])add(at,'glass');
      add(run.counter?3.88:5.7,'wind');add(run.counter?3.88:6.46,'blast');},
    timedebt(){repeat(.63,.409,6,'beat');repeat(3.2,.636,7,'tick');
      if(!run.counter)repeat(4.16,1.272,3,'bell');},
    timeloop(){for(let i=0;i<(run.counter?2:3);i++){
      add(.6+i*3,'bell');for(const s of [1.32,2.57])for(let j=0;j<=i;j++)add(s+i*3+j*.096,'wind',1/(j+1));
    }add(run.counter?5.16:9.6,'blast');}
  };
  actions[run.key]();
  return events.filter(e=>e.at<run.duration);
}
