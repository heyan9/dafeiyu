const{app,BrowserWindow,Menu,Tray,ipcMain,dialog,shell,clipboard,screen,desktopCapturer,session,Notification,globalShortcut,nativeImage}=require('electron');
const fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process');
if(!app.requestSingleInstanceLock())app.exit();
let cfg={folders:[]},WS,ball,chat,tray,CF;const okF=new Set(),save=()=>{try{fs.writeFileSync(CF,JSON.stringify(cfg))}catch{}};
let BW=84;const pre=path.join(__dirname,'preload.js');
function showChat(){const b=ball.getBounds(),w=chat.getBounds(),a=screen.getDisplayMatching(b).workArea;let x=b.x+b.width-w.width,y=b.y-w.height-8;if(y<a.y)y=b.y+b.height+8;
 x=Math.min(Math.max(x,a.x),a.x+a.width-w.width);y=Math.min(Math.max(y,a.y),a.y+a.height-w.height);chat.setPosition(x,y);chat.show();chat.focus();ball.webContents.send('dot',0)}
const toggle=()=>chat.isVisible()?chat.hide():showChat();
async function menu(){const ev=s=>chat.webContents.executeJavaScript(s).catch(()=>{}),w=await ev('window.__watchState&&window.__watchState()'),au=await ev('window.__getAuto&&window.__getAuto()'),ck=sel=>()=>{showChat();ev(`document.querySelector('${sel}').click()`)};
 Menu.buildFromTemplate([{label:'打开完整聊天（点球是小输入框，滚轮调球大小）',click:showChat},{label:'语音通话',click:ck('#bc')},{label:'日记',click:ck('#bd')},{label:'记忆',click:ck('#bm')},{label:'设置',click:ck('#bs')},{type:'separator'},
 {label:'陪伴模式（定时看屏幕）',type:'checkbox',checked:!!w,click:()=>ev('window.__toggleWatch()')},
 {label:'朗读她的回复',type:'checkbox',checked:!!au,click:i=>ev('window.__setAuto('+i.checked+')')},{label:'允许她看屏幕',type:'checkbox',checked:cfg.screenOK!==false,click:i=>{cfg.screenOK=i.checked;save()}},
 {label:'开机自启',type:'checkbox',checked:app.getLoginItemSettings().openAtLogin,click:i=>app.setLoginItemSettings({openAtLogin:i.checked})},{type:'separator'},{label:'退出',click:()=>app.exit()}]).popup({window:ball})}
async function shot(){if(cfg.screenOK===undefined){const r=await dialog.showMessageBox({type:'question',message:'允许大肥鱼偶尔看你的屏幕吗？',detail:'截图只会发给你设置的聊天模型，不会保存。之后可在悬浮球右键菜单里随时关闭。',buttons:['允许','不允许'],defaultId:0});cfg.screenOK=r.response==0;save()}
 if(!cfg.screenOK)return null;const d=screen.getPrimaryDisplay(),L=await desktopCapturer.getSources({types:['screen'],thumbnailSize:d.size}),s=L.find(x=>x.display_id==String(d.id))||L[0];if(!s)return null;
 const im=s.thumbnail,z=im.getSize(),k=Math.min(1,1280/Math.max(z.width,z.height)),f=i=>'data:image/jpeg;base64,'+i.toJPEG(70).toString('base64');
 return{full:f(im.resize({width:Math.round(z.width*k),height:Math.round(z.height*k)})),thumb:f(im.resize({width:420,height:Math.round(420*z.height/z.width)}))}}
const P=()=>({桌面:app.getPath('desktop'),下载:app.getPath('downloads'),文档:app.getPath('documents'),工作区:WS});
const rs=p=>{p=String(p||'');for(const[k,v]of Object.entries(P()))if(p==k||p.startsWith(k+'/')||p.startsWith(k+'\\'))return path.join(v,p.slice(k.length));return p.startsWith('~')?path.join(os.homedir(),p.slice(1)):path.resolve(WS,p)};
const inside=p=>[...Object.values(P()),...cfg.folders].some(r=>{const x=path.relative(r,p);return!x.startsWith('..')&&!path.isAbsolute(x)});
const MUT=new Set(['write','edit','mkdir','move','copyfile','trash','run','open']),IMG=/\.(png|jpe?g|gif|webp)$/i,TXT=/\.(txt|md|js|ts|py|json|csv|html|css|java|c|cpp|cs|go|rs|lua|yml|yaml|log|ini|xml)$/i;
async function tools(cs){const m=cs.filter(c=>MUT.has(c.tool)||((c.tool=='ls'||c.tool=='read')&&!inside(rs(c.path))));
 if(m.length){const r=await dialog.showMessageBox({type:'warning',message:'大肥鱼想在你的电脑上执行 '+m.length+' 个操作',detail:m.map(c=>c.tool+' '+(c.cmd||c.url||[c.path,c.from,c.to].filter(Boolean).join(' → '))).join('\n').slice(0,1500),buttons:['允许','拒绝'],defaultId:1,cancelId:1});if(r.response)return cs.map(()=>({error:'用户拒绝了'}))}
 const o=[];for(const c of cs){try{o.push(await one(c))}catch(e){o.push({error:e.message})}}return o}
async function one(c){const p=c.path&&rs(c.path);switch(c.tool){
case'ls':return{text:fs.readdirSync(p,{withFileTypes:true}).slice(0,300).map(e=>(e.isDirectory()?'[目录] ':'')+e.name).join('\n')||'(空)'};
case'read':if(IMG.test(p)){const im=nativeImage.createFromPath(p),s=im.getSize(),k=Math.min(1,1280/Math.max(s.width,s.height));return{text:'图片已附上',image:'data:image/jpeg;base64,'+im.resize({width:Math.round(s.width*k)||1,height:Math.round(s.height*k)||1}).toJPEG(80).toString('base64')}}
 if(/\.(docx|pptx|xlsx|pdf)$/i.test(p))return{error:'桌面版暂不支持直接读 Office/PDF，请让用户另存为 txt 或粘贴内容'};return{text:fs.readFileSync(p,'utf8').slice(0,20000)};
case'write':fs.mkdirSync(path.dirname(p),{recursive:true});if(fs.existsSync(p))fs.copyFileSync(p,p+'.bak');fs.writeFileSync(p,c.content??'');return{text:'已写入 '+p};
case'edit':{const t=fs.readFileSync(p,'utf8');if(!t.includes(c.find))return{error:'没找到要替换的文字'};fs.copyFileSync(p,p+'.bak');fs.writeFileSync(p,t.replace(c.find,()=>c.replace));return{text:'已修改 '+p}}
case'mkdir':fs.mkdirSync(p,{recursive:true});return{text:'已创建'};
case'move':fs.mkdirSync(path.dirname(rs(c.to)),{recursive:true});fs.renameSync(rs(c.from),rs(c.to));return{text:'已移动'};
case'copyfile':fs.mkdirSync(path.dirname(rs(c.to)),{recursive:true});fs.copyFileSync(rs(c.from),rs(c.to));return{text:'已复制'};
case'trash':await shell.trashItem(p);return{text:'已放入回收站'};
case'run':return await new Promise(r=>{const w=process.platform=='win32';cp.execFile(w?'powershell.exe':'/bin/bash',w?['-NoProfile','-Command','[Console]::OutputEncoding=[Text.Encoding]::UTF8;'+c.cmd]:['-lc',c.cmd],{cwd:c.cwd?rs(c.cwd):WS,timeout:60000,maxBuffer:1e6,windowsHide:true},(e,o,er)=>r({text:((o||'')+(er||'')+(e&&!o&&!er?e.message:'')).slice(0,8000)||'完成'}))});
case'open':if(!/^https?:\/\//.test(c.url))return{error:'只能打开网页'};shell.openExternal(c.url);return{text:'已打开'};
case'copy':clipboard.writeText(String(c.text||''));return{text:'已复制到剪贴板'};
case'clip':return{text:clipboard.readText().slice(0,8000)};
case'paths':return{text:Object.entries(P()).map(([k,v])=>k+'：'+v).join('\n')};
default:return{error:'桌面版暂未实现 '+c.tool+'（已实现：ls read write edit mkdir move copyfile trash run open copy clip paths）'}}}
function walk(d,o=[],n=0){if(n>3||o.length>400)return o;try{for(const e of fs.readdirSync(d,{withFileTypes:true})){if(e.name[0]=='.'||e.name=='node_modules')continue;const p=path.join(d,e.name);e.isDirectory()?walk(p,o,n+1):TXT.test(e.name)&&o.push(p)}}catch{}return o}
ipcMain.handle('folders',()=>cfg.folders);
ipcMain.handle('pick',async()=>{const r=await dialog.showOpenDialog({properties:['openDirectory']});if(r.canceled)return null;const p=r.filePaths[0];if(!cfg.folders.includes(p))cfg.folders.push(p);save();return p});
ipcMain.handle('recent',async(e,dir,n)=>{if(!cfg.folders.includes(dir))return[];if(!okF.has(dir)){const r=await dialog.showMessageBox({message:'允许大肥鱼读取这个文件夹里最近改动的文件来写日记吗？',detail:dir,buttons:['允许','不允许']});if(r.response)return[];okF.add(dir)}
 return walk(dir).map(p=>({p,t:fs.statSync(p).mtimeMs})).sort((a,b)=>b.t-a.t).slice(0,n).map(x=>({rel:path.relative(dir,x.p),text:fs.readFileSync(x.p,'utf8').slice(0,1500)}))});
ipcMain.handle('info',()=>({platform:process.platform,desktop:app.getPath('desktop'),documents:app.getPath('documents'),downloads:app.getPath('downloads'),workspace:WS}));
ipcMain.handle('tools',(e,c)=>tools(c));ipcMain.handle('shot',shot);
ipcMain.on('hide',()=>chat.hide());ipcMain.on('avatar',(e,u)=>{cfg.avatar=u;save();ball.webContents.send('av',u)});ipcMain.on('getav',e=>e.returnValue=cfg.avatar||'');
ipcMain.on('ping',()=>{});
ipcMain.on('notify',()=>{});
let ds;ipcMain.on('bd',()=>{ds=ball.getPosition()});ipcMain.on('bm',(e,dx,dy)=>{if(ds)ball.setBounds({x:ds[0]+dx,y:ds[1]+dy,width:BW,height:BW});bub&&bub.isVisible()&&placeBub()});
ipcMain.on('bu',()=>{cfg.ball=ball.getPosition();save()});ipcMain.on('bc',()=>toggleQuick());ipcMain.on('bx',menu);
let quick,bub,pin=false,st;
const clamp=(v,a,b)=>Math.min(Math.max(v,a),Math.max(a,b));
function showQuick(){const b=ball.getBounds(),a=screen.getDisplayMatching(b).workArea,W=300,H=60,right=b.x+b.width/2<a.x+a.width/2;
 quick.setBounds({x:Math.round(clamp(right?b.x+b.width-2:b.x-W+2,a.x,a.x+a.width-W)),y:Math.round(clamp(b.y+b.height/2-H/2,a.y,a.y+a.height-H)),width:W,height:H});
 quick.show();quick.focus();quick.webContents.send('show',right?'l':'r');ball.webContents.send('dot',0)}
function placeBub(){const b=ball.getBounds(),a=screen.getDisplayMatching(b).workArea,W=320,H=300,right=b.x+b.width/2>=a.x+a.width/2,bottom=Math.min(b.y,b.y+b.height/2-30)-2;
 bub.setBounds({x:Math.round(clamp(right?b.x+b.width-W:b.x,a.x,a.x+a.width-W)),y:Math.round(Math.max(a.y,bottom-H)),width:W,height:H});return right?'r':'l'}
const toggleQuick=()=>quick.isVisible()?quick.hide():showQuick();
ipcMain.handle('qsend',(e,t)=>chat.webContents.executeJavaScript('window.__quickSend('+JSON.stringify(t)+')'));
ipcMain.handle('qasr',(e,b)=>chat.webContents.executeJavaScript('window.__quickAsr('+JSON.stringify(b)+')'));
ipcMain.handle('qauto',async(e,v)=>{if(v!==undefined)await chat.webContents.executeJavaScript('window.__setAuto('+!!v+')');return chat.webContents.executeJavaScript('window.__getAuto()')});
ipcMain.on('qpin',(e,v)=>{pin=v});ipcMain.on('qfull',()=>{quick.hide();showChat()});ipcMain.on('qhide',()=>quick.hide());ipcMain.on('bempty',()=>bub&&bub.hide());
ipcMain.on('reply',(e,t)=>{if(quick&&!quick.isDestroyed())quick.webContents.send('reply');if(!bub||chat.isVisible())return;const sd=placeBub();bub.showInactive();bub.webContents.send('say',String(t),sd)});
ipcMain.on('bs',(e,dir)=>{const b=ball.getBounds(),n=Math.max(20,Math.min(220,BW+dir*(BW<60?4:8)));if(n==BW)return;ball.setBounds({x:Math.round(b.x+(b.width-n)/2),y:Math.round(b.y+(b.height-n)/2),width:n,height:n});BW=n;bub&&bub.isVisible()&&placeBub();clearTimeout(st);st=setTimeout(()=>{cfg.size=BW;cfg.ball=ball.getPosition();save()},500)});
app.on('window-all-closed',()=>{});
app.whenReady().then(()=>{CF=path.join(app.getPath('userData'),'cfg.json');try{cfg={...cfg,...JSON.parse(fs.readFileSync(CF,'utf8'))}}catch{}
 BW=cfg.size||84;WS=path.join(app.getPath('documents'),'大肥鱼工作区');fs.mkdirSync(WS,{recursive:true});
 session.defaultSession.setPermissionRequestHandler((w,p,cb)=>cb(['media','notifications','clipboard-sanitized-write'].includes(p)));
 const a=screen.getPrimaryDisplay().workArea,bp=cfg.ball||[a.x+a.width-120,a.y+a.height-140];
 ball=new BrowserWindow({width:BW,height:BW,x:bp[0],y:bp[1],frame:false,transparent:true,alwaysOnTop:true,skipTaskbar:true,resizable:false,minWidth:20,minHeight:20,hasShadow:false,focusable:false,webPreferences:{nodeIntegration:true,contextIsolation:false}});
 ball.setAlwaysOnTop(true,'screen-saver');ball.setContentProtection(true);ball.loadFile(path.join(__dirname,'ball.html'));
 chat=new BrowserWindow({width:400,height:680,show:false,frame:false,alwaysOnTop:true,skipTaskbar:true,backgroundColor:'#ffffff',webPreferences:{preload:pre,webSecurity:false,backgroundThrottling:false,autoplayPolicy:'no-user-gesture-required'}});
 chat.setContentProtection(true);chat.loadFile(path.join(__dirname,'app','index.html'));chat.on('close',e=>{e.preventDefault();chat.hide()});

 quick=new BrowserWindow({width:300,height:60,show:false,frame:false,transparent:true,alwaysOnTop:true,skipTaskbar:true,resizable:false,hasShadow:false,webPreferences:{nodeIntegration:true,contextIsolation:false,backgroundThrottling:false}});
 quick.setAlwaysOnTop(true,'screen-saver');quick.setContentProtection(true);quick.loadFile(path.join(__dirname,'quick.html'));
 bub=new BrowserWindow({width:320,height:300,show:false,frame:false,transparent:true,alwaysOnTop:true,skipTaskbar:true,resizable:false,hasShadow:false,focusable:false,webPreferences:{nodeIntegration:true,contextIsolation:false,backgroundThrottling:false}});
 bub.setAlwaysOnTop(true,'screen-saver');bub.setIgnoreMouseEvents(true);bub.setContentProtection(true);bub.loadFile(path.join(__dirname,'bubble.html'));
 quick.on('blur',()=>{if(!pin)setTimeout(()=>{if(quick&&!quick.isDestroyed()&&!quick.isFocused()&&!pin)quick.hide()},150)});
 tray=new Tray(nativeImage.createFromPath(path.join(__dirname,'icon.png')));tray.setToolTip('大肥鱼');tray.on('click',toggle);tray.setContextMenu(Menu.buildFromTemplate([{label:'显示/隐藏聊天',click:toggle},{label:'退出',click:()=>app.exit()}]));
 globalShortcut.register('Control+Alt+F',toggleQuick)});
