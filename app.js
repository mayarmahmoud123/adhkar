(() => {
  "use strict";
  const KEY = "dhikr-app-v1";
  const defaults = [
    "أستغفر الله","أستغفر الله العظيم","سبحان الله وبحمده","سبحان الله",
    "الحمد لله","لا إله إلا الله","الله أكبر","اللهم صل وسلم على نبينا محمد"
  ];
  const todayKey = () => new Date().toLocaleDateString("en-CA");
  const dateLabel = key => new Date(key + "T12:00:00").toLocaleDateString("ar-EG",{weekday:"long",year:"numeric",month:"long",day:"numeric"});
  const fresh = () => ({phrases:defaults.map((text,i)=>({id:"d"+i,text,custom:false,count:0})),selected:"d0",goal:100,daily:{},pending:{},theme:"light",lastDate:todayKey()});
  let state = load();
  let undoStack = [];
  function load(){
    try {
      const raw = JSON.parse(localStorage.getItem(KEY));
      if (!raw || !Array.isArray(raw.phrases)) return fresh();
      return {...fresh(),...raw,phrases:raw.phrases,pending:raw.pending&&typeof raw.pending==="object"?raw.pending:{}};
    } catch { return fresh(); }
  }
  function save(){ state.lastDate=todayKey(); localStorage.setItem(KEY,JSON.stringify(state)); }
  function ensureDay(){ const k=todayKey(); if(!state.daily[k]) state.daily[k]={total:0,counts:{},sessions:[]}; return state.daily[k]; }
  function el(id){return document.getElementById(id);}
  function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  function totalToday(){return ensureDay().total;}
  function phraseCount(id){return state.phrases.find(p=>p.id===id)?.count||0;}
  function toast(msg){const t=el("toast");t.textContent=msg;t.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove("show"),2200);}
  function selected(){return state.phrases.find(p=>p.id===state.selected)||state.phrases[0];}
  function render(){
    document.body.classList.toggle("dark",state.theme==="dark");
    el("themeBtn").textContent=state.theme==="dark"?"☀":"☾";
    const day=ensureDay(), current=selected();
    el("todayTotal").textContent=day.total.toLocaleString("ar-EG");
    el("usedCount").textContent=Object.values(day.counts).filter(v=>v>0).length.toLocaleString("ar-EG");
    el("goalLabel").textContent=state.goal.toLocaleString("ar-EG");
    el("selectedDhikr").textContent=current?.text||"";
    el("counterNumber").textContent=((state.pending?.[current?.id]||0)).toLocaleString("ar-EG");
    el("goalProgressText").textContent=`${day.total.toLocaleString("ar-EG")} / ${state.goal.toLocaleString("ar-EG")}`;
    el("goalProgress").style.width=Math.min(100,day.total/state.goal*100)+"%";
    el("dhikrList").innerHTML=state.phrases.map(p=>`<button class="dhikr-option ${p.id===state.selected?"selected":""}" data-select="${esc(p.id)}"><span class="phrase">${esc(p.text)}</span><span class="amount">${p.count.toLocaleString("ar-EG")}</span></button>`).join("");
    el("statsTotal").textContent=day.total.toLocaleString("ar-EG");
    el("dailyGoal").value=String(state.goal);
    const active=state.phrases.filter(p=>(day.counts[p.id]||0)>0);
    el("statsBreakdown").innerHTML=active.length?active.map(p=>`<div class="breakdown-row"><span>${esc(p.text)}</span><strong>${(day.counts[p.id]||0).toLocaleString("ar-EG")}</strong></div>`).join(""):'<div class="empty">ابدئي الذكر لتظهر إحصائياتك هنا.</div>';
    renderWeek(); renderHistory(); renderManage();
  }
  function renderWeek(){
    const keys=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-(6-i));return d.toLocaleDateString("en-CA")});
    const values=keys.map(k=>state.daily[k]?.total||0), max=Math.max(1,...values);
    el("weekChart").innerHTML=keys.map((k,i)=>{const d=new Date(k+"T12:00:00");const day=d.toLocaleDateString("ar-EG",{weekday:"short"});const v=values[i];return `<div class="day-column"><b>${v? v.toLocaleString("ar-EG"):""}</b><div class="bar-track"><span class="bar" style="height:${v?Math.max(4,v/max*100):3}%"></span></div><small>${day}</small></div>`}).join("");
  }
  function renderHistory(){
    const entries=Object.entries(state.daily).filter(([,d])=>d.total>0).sort((a,b)=>b[0].localeCompare(a[0]));
    el("historyDays").textContent=`${entries.length.toLocaleString("ar-EG")} يوم`;
    el("historyList").innerHTML=entries.length?entries.map(([key,d],i)=>`<details class="history-day" ${i===0?"open":""}><summary class="history-day-head"><span><strong>${dateLabel(key)}</strong><small>اضغطي لعرض التفاصيل</small></span><strong>${d.total.toLocaleString("ar-EG")} مرة</strong></summary><div class="history-detail">${Object.entries(d.counts||{}).filter(([,v])=>v>0).map(([id,v])=>{const p=state.phrases.find(x=>x.id===id);return `<div><span>${esc(p?.text||"ذكر سابق")}</span><b>${v.toLocaleString("ar-EG")}</b></div>`}).join("")}</div></details>`).join(""):'<div class="empty">لا يوجد سجل بعد. كل ما تذكرينه سيُحفظ هنا تلقائيًا.</div>';
  }
  function renderManage(){
    el("manageList").innerHTML=state.phrases.map(p=>`<div class="manage-item"><span>${esc(p.text)}</span><div class="manage-actions">${p.custom?`<button class="mini-btn" data-edit="${esc(p.id)}">تعديل</button><button class="mini-btn delete" data-delete="${esc(p.id)}">حذف</button>`:"<small class='muted'>أساسي</small>"}</div></div>`).join("");
  }
  function addCount(){
    const p=selected(); if(!p)return;
    if(!state.pending)state.pending={};
    undoStack.push({id:p.id,day:todayKey()});
    state.pending[p.id]=(state.pending[p.id]||0)+1;
    save();render();
    if(navigator.vibrate) navigator.vibrate(12);
  }
  function undo(){
    const last=undoStack.pop();
    if(!last||last.day!==todayKey()){toast("لا توجد ضغطة حديثة للتراجع عنها.");return;}
    const pending=state.pending||{};
    if(!pending[last.id]){toast("لا توجد ضغطة حديثة للتراجع عنها.");return;}
    pending[last.id]=Math.max(0,pending[last.id]-1);
    if(!pending[last.id])delete pending[last.id];
    save();render();toast("تم التراجع عن آخر ضغطة");
  }
  function resetSelected(){
    const p=selected();if(!p)return;
    ask("تصفير العداد",`هل تريدين تصفير الرقم الظاهر لذكر «${p.text}»؟ ستظل إحصائيات اليوم والسجل محفوظين كما هما.`,()=>{
      // Commit this completed session once, then clear only its temporary counter.
      const amount=state.pending?.[p.id]||0;
      if(amount>0){
        const d=ensureDay();
        p.count=(p.count||0)+amount;
        d.total=(d.total||0)+amount;
        d.counts[p.id]=(d.counts[p.id]||0)+amount;
        if(!Array.isArray(d.sessions))d.sessions=[];
        d.sessions.push({dhikrId:p.id,count:amount,at:new Date().toISOString()});
        delete state.pending[p.id];
      }
      undoStack=undoStack.filter(item=>item.id!==p.id);
      save();render();toast(amount?`تم حفظ ${amount.toLocaleString("ar-EG")} في الإحصائيات والسجل`:"العداد بالفعل صفر");
    });
  }
  function ask(title,message,action){
    el("dialogTitle").textContent=title;
    el("dialogText").textContent=message;
    const dlg=el("confirmDialog");
    const form=dlg.querySelector("form");
    const handler=e=>{
      if(e.submitter?.value==="confirm")action();
      form.removeEventListener("submit",handler);
    };
    form.addEventListener("submit",handler,{once:true});
    dlg.showModal();
  }
  function addPhrase(text){
    const clean=text.trim();if(!clean)return;
    if(state.phrases.some(p=>p.text===clean)){toast("هذا الذكر موجود بالفعل.");return;}
    const id="c"+Date.now();state.phrases.push({id,text:clean,custom:true,count:0});state.selected=id;save();render();toast("تمت إضافة الذكر");
  }
  function todayAchievement(){
    const day=ensureDay(), counts={...(day.counts||{})};
    for(const [id,value] of Object.entries(state.pending||{})) counts[id]=(counts[id]||0)+(Number(value)||0);
    const rows=state.phrases.map(p=>({text:p.text,count:counts[p.id]||0})).filter(x=>x.count>0).sort((a,b)=>b.count-a.count);
    const total=rows.reduce((sum,row)=>sum+row.count,0);
    return {total,rows,date:new Date().toLocaleDateString("ar-EG",{weekday:"long",year:"numeric",month:"long",day:"numeric"})};
  }
  function shareText(){
    const stats=todayAchievement();
    const details=stats.rows.length?stats.rows.map(row=>`• ${row.text}: ${row.count.toLocaleString("ar-EG")} مرة`).join("\n"):"لسه بداية الورد، اللهم بارك في القليل وكثّره 🌱";
    return `إنجازي اليوم في تطبيق ذِكر 🌿\n${stats.total.toLocaleString("ar-EG")} ذكرًا\n${details}\nاللهم أعنّا على ذكرك وشكرك وحسن عبادتك.`;
  }
  async function share(){
    const text=shareText();
    if(navigator.share){try{await navigator.share({title:"إنجازي اليوم - ذِكر",text});}catch(e){if(e.name!=="AbortError")copyText(text);}}
    else copyText(text);
  }
  let achievementBlob=null;
  function roundedRect(ctx,x,y,w,h,r){
    ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();
  }
  function makeAchievementImage(){
    const stats=todayAchievement(), canvas=document.createElement("canvas");
    canvas.width=1080;canvas.height=1350;
    const ctx=canvas.getContext("2d");
    const bg=ctx.createLinearGradient(0,0,1080,1350);bg.addColorStop(0,"#102f20");bg.addColorStop(1,"#285b3b");ctx.fillStyle=bg;ctx.fillRect(0,0,1080,1350);
    ctx.fillStyle="rgba(235,214,160,.10)";ctx.beginPath();ctx.arc(1000,120,260,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(80,1280,230,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="rgba(235,214,160,.32)";ctx.lineWidth=3;roundedRect(ctx,42,42,996,1266,38);ctx.stroke();
    ctx.textAlign="center";ctx.direction="rtl";ctx.fillStyle="#f1dca5";ctx.font="bold 66px Tahoma, Arial, sans-serif";ctx.fillText("ذِكــر",540,175);
    ctx.fillStyle="#f5f7ef";ctx.font="bold 48px Tahoma, Arial, sans-serif";ctx.fillText("إنجازي اليوم",540,290);
    ctx.fillStyle="#d9e8d8";ctx.font="30px Tahoma, Arial, sans-serif";ctx.fillText(stats.date,540,350);
    const card=ctx.createLinearGradient(150,405,930,780);card.addColorStop(0,"#f5f0df");card.addColorStop(1,"#e6eddf");ctx.fillStyle=card;roundedRect(ctx,115,420,850,360,34);ctx.fill();
    ctx.fillStyle="#315a3b";ctx.font="bold 42px Tahoma, Arial, sans-serif";ctx.fillText("إجمالي الأذكار",540,515);
    ctx.fillStyle="#173f2b";ctx.font="bold 126px Tahoma, Arial, sans-serif";ctx.fillText(stats.total.toLocaleString("ar-EG"),540,665);
    ctx.fillStyle="#52765a";ctx.font="30px Tahoma, Arial, sans-serif";ctx.fillText("ما شاء الله، تقبّل الله منكِ",540,730);
    ctx.fillStyle="#f5f7ef";ctx.font="bold 38px Tahoma, Arial, sans-serif";ctx.fillText("تفاصيل وردي",540,875);
    const rows=stats.rows.slice(0,5);ctx.textAlign="right";ctx.direction="rtl";ctx.font="32px Tahoma, Arial, sans-serif";
    if(rows.length){rows.forEach((row,i)=>{const y=950+i*66;ctx.fillStyle="rgba(255,255,255,.10)";roundedRect(ctx,125,y-42,830,54,15);ctx.fill();ctx.fillStyle="#f5f7ef";const label=row.text.length>27?row.text.slice(0,26)+"…":row.text;ctx.fillText(label,915,y-4);ctx.textAlign="left";ctx.fillStyle="#f1dca5";ctx.font="bold 30px Tahoma, Arial, sans-serif";ctx.fillText(`${row.count.toLocaleString("ar-EG")} مرة`,165,y-4);ctx.textAlign="right";ctx.font="32px Tahoma, Arial, sans-serif";});}
    else{ctx.textAlign="center";ctx.fillStyle="#e4eee3";ctx.font="30px Tahoma, Arial, sans-serif";ctx.fillText("ابدئي وردك اليوم، كل ذكر له أثر 🌱",540,980);}
    ctx.textAlign="center";ctx.fillStyle="#f1dca5";ctx.font="30px Tahoma, Arial, sans-serif";ctx.fillText("اللهم أعنّا على ذكرك وشكرك وحسن عبادتك",540,1220);
    return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("تعذر إنشاء الصورة")),"image/png"));
  }
  async function prepareAchievement(){
    try{
      achievementBlob=await makeAchievementImage();
      el("achievementPreview").src=URL.createObjectURL(achievementBlob);
      el("achievementDialog").showModal();
    }catch(error){toast("حصلت مشكلة أثناء تجهيز الصورة. حاولي مرة تانية.");}
  }
  function downloadAchievement(){
    if(!achievementBlob)return;
    const url=URL.createObjectURL(achievementBlob),a=document.createElement("a");
    a.href=url;a.download=`dhikr-achievement-${todayKey()}.png`;document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1500);toast("تم حفظ صورة إنجازك");
  }
  async function sendAchievement(){
    if(!achievementBlob)return;
    const file=new File([achievementBlob],`dhikr-achievement-${todayKey()}.png`,{type:"image/png"});
    const text=shareText();
    if(navigator.share&&navigator.canShare&&navigator.canShare({files:[file]})){
      try{await navigator.share({files:[file],title:"إنجازي اليوم - ذِكر",text});}
      catch(error){if(error.name!=="AbortError"){downloadAchievement();copyText(text,"تم حفظ الصورة ونسخ ملخص الإنجاز");}}
    }else{
      downloadAchievement();
      if(navigator.share){try{await navigator.share({title:"إنجازي اليوم - ذِكر",text});}catch(error){if(error.name!=="AbortError")copyText(text);}}
      else copyText(text,"تم حفظ الصورة ونسخ ملخص الإنجاز");
    }
  }
  async function shareSite(){
    const url=window.location.href.split("#")[0];
    if(navigator.share){
      try{await navigator.share({title:"ذِكر | عدّاد الأذكار",text:"جرّبي موقع ذِكر للأذكار والتسبيح 🌿",url});}
      catch(e){if(e.name!=="AbortError")copyText(url,"تم نسخ رابط الموقع");}
    }else{
      copyText(url,"تم نسخ رابط الموقع");
    }
  }
  async function copyText(text,successMessage="تم نسخ الملخص"){try{await navigator.clipboard.writeText(text);toast(successMessage);}catch{const ta=document.createElement("textarea");ta.value=text;document.body.appendChild(ta);ta.select();document.execCommand("copy");ta.remove();toast(successMessage);}}
  document.querySelectorAll(".tab").forEach(btn=>btn.addEventListener("click",()=>{
    document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b===btn));
    document.querySelectorAll(".view").forEach(v=>v.classList.remove("active"));
    el(btn.dataset.view+"View").classList.add("active");
  }));
  el("dhikrList").addEventListener("click",e=>{const b=e.target.closest("[data-select]");if(!b)return;state.selected=b.dataset.select;save();render();});
  el("countBtn").addEventListener("click",addCount);el("undoBtn").addEventListener("click",undo);el("resetBtn").addEventListener("click",resetSelected);
  el("addForm").addEventListener("submit",e=>{e.preventDefault();addPhrase(el("newDhikr").value);el("newDhikr").value="";});
  el("dailyGoal").addEventListener("change",e=>{state.goal=Number(e.target.value)||100;save();render();});
  el("themeBtn").addEventListener("click",()=>{state.theme=state.theme==="dark"?"light":"dark";save();render();});
  el("shareBtn").addEventListener("click",share);
  el("shareImageBtn").addEventListener("click",prepareAchievement);
  el("sendAchievementBtn").addEventListener("click",sendAchievement);
  el("downloadAchievementBtn").addEventListener("click",downloadAchievement);
  el("achievementDialog").addEventListener("close",()=>{const src=el("achievementPreview").src;if(src.startsWith("blob:"))URL.revokeObjectURL(src);});
  el("copyBtn").addEventListener("click",()=>copyText(shareText()));
  el("shareSiteBtn").addEventListener("click",shareSite);
  el("shareLinkBtn").addEventListener("click",shareSite);

  // Direct PWA installation from the user's button whenever the browser exposes it.
  let installPrompt=null;
  let installInProgress=false;
  const installBtn=el("installBtn");
  const installHelpDialog=el("installHelpDialog");
  const installHelpText=el("installHelpText");

  function showInstallHelp(message){
    installHelpText.textContent=message;
    if(!installHelpDialog.open)installHelpDialog.showModal();
  }

  window.addEventListener("beforeinstallprompt",event=>{
    // Keep the browser's native install prompt for the explicit button click.
    event.preventDefault();
    installPrompt=event;
    installBtn.hidden=false;
  });

  window.addEventListener("appinstalled",()=>{
    installPrompt=null;
    installBtn.hidden=true;
    toast("تم تثبيت تطبيق ذِكر بنجاح 🌿");
  });

  installBtn.addEventListener("click",async()=>{
    if(installInProgress)return;

    // This is the native install dialog, opened directly by the user's click.
    if(installPrompt){
      const promptEvent=installPrompt;
      installPrompt=null;
      installInProgress=true;
      try{
        await promptEvent.prompt();
        const choice=await promptEvent.userChoice;
        if(choice?.outcome==="accepted"){
          toast("جاري تثبيت ذِكر 🌿");
        }else{
          toast("لم يتم التثبيت. يمكنك الضغط على تنزيل مرة أخرى لاحقًا.");
        }
      }catch(error){
        showInstallHelp("المتصفح لم يعرض نافذة التثبيت الآن. افتحي قائمة المتصفح واختاري «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».");
      }finally{
        installInProgress=false;
      }
      return;
    }

    const ua=navigator.userAgent||"";
    const isIOS=/iPad|iPhone|iPod/.test(ua)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
    const isAndroid=/Android/i.test(ua);
    const isInstalled=window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone===true;

    if(isInstalled){
      installBtn.hidden=true;
      toast("تطبيق ذِكر مثبت بالفعل على جهازك 🌿");
    }else if(isIOS){
      showInstallHelp("على iPhone أو iPad: اضغطي زر المشاركة في Safari، ثم اختاري «إضافة إلى الشاشة الرئيسية»، وبعدها اضغطي «إضافة».");
    }else if(isAndroid){
      showInstallHelp("لو لم تظهر نافذة التثبيت تلقائيًا: افتحي قائمة Chrome (⋮)، ثم اختاري «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية». قد لا يعرض Chrome نافذة التثبيت إلا عندما يكون الموقع مؤهلًا للتثبيت.");
    }else{
      showInstallHelp("على Chrome أو Edge: استخدمي زر التثبيت الذي يظهر بجانب شريط العنوان، أو افتحي قائمة المتصفح واختاري «تثبيت ذِكر». إذا كان المتصفح مؤهلًا ووفّر نافذة التثبيت للموقع، سيستدعيها زر «تنزيل التطبيق» مباشرة.");
    }
  });

  if(window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone===true){
    installBtn.hidden=true;
  }
  el("manageList").addEventListener("click",e=>{
    const del=e.target.closest("[data-delete]"),edit=e.target.closest("[data-edit]");
    if(del){const p=state.phrases.find(x=>x.id===del.dataset.delete);ask("حذف الذكر",`هل تريدين حذف «${p.text}»؟ ستبقى أرقام الأيام السابقة في السجل.`,()=>{state.phrases=state.phrases.filter(x=>x.id!==p.id);if(state.selected===p.id)state.selected=state.phrases[0]?.id;save();render();toast("تم حذف الذكر");});}
    if(edit){const p=state.phrases.find(x=>x.id===edit.dataset.edit);const value=prompt("عدّلي نص الذكر:",p.text);if(value?.trim()){p.text=value.trim();save();render();toast("تم تعديل الذكر");}}
  });
  // Persist a snapshot of today's totals before the date changes or the page closes.
  window.addEventListener("pagehide",save);
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")save();});
  window.addEventListener("pageshow",()=>{try{const latest=JSON.parse(localStorage.getItem(KEY));if(latest&&Array.isArray(latest.phrases)){state={...state,...latest,pending:latest.pending&&typeof latest.pending==="object"?latest.pending:{}};render();}}catch{}});
  if("serviceWorker" in navigator && location.protocol!=="file:"){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));}
  render();
})();