import express from 'express';
import {fileURLToPath} from 'node:url';
const app=express();
const fromRoot=p=>fileURLToPath(new URL('../'+p,import.meta.url));
app.use('/vendor/three',express.static(fromRoot('node_modules/three/build')));
app.use('/vendor/three-addons',express.static(fromRoot('node_modules/three/examples/jsm')));
app.get('/',(_,res)=>res.redirect('/motion-check.html'));
app.use(express.static(fromRoot('public')));
app.listen(4177,'127.0.0.1',()=>console.log('http://127.0.0.1:4177/motion-check.html'));
