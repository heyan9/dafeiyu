const{contextBridge:C,ipcRenderer:R,webUtils}=require('electron');
const I=c=>(...a)=>R.invoke(c,...a);
C.exposeInMainWorld('desktop',{tools:I('tools'),screenshot:I('shot'),info:I('info'),folders:I('folders'),pickFolder:I('pick'),readRecent:I('recent'),
 hide:()=>R.send('hide'),avatar:u=>R.send('avatar',u),ping:()=>R.send('ping'),notify:(t,b)=>R.send('notify',t,b),reply:t=>R.send('reply',t)});
addEventListener('drop',e=>{const L=[...(e.dataTransfer?e.dataTransfer.files:[])].filter(f=>!/^image\//.test(f.type)).map(f=>({path:webUtils.getPathForFile(f),name:f.name}));
 if(L.length)dispatchEvent(new CustomEvent('desktop-files',{detail:JSON.stringify(L)}))},true);
