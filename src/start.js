"use strict";
const $ = s => document.querySelector(s);
const dialog = $("dialog"), form = $("#editor");
let editing = false;
let data = {theme:document.documentElement.dataset.theme||"glass",clock:false,search:false,links:[],read:[],layout:2};
let ready=false;
document.addEventListener("aeris-data",event=>{
  const saved=JSON.parse(event.detail);
  if(saved.links){
    saved.links=saved.links.filter(row=>!legacyLinks.some(old=>JSON.stringify(row)===JSON.stringify(old)));
    if(!saved.layout){
      if(saved.theme==="sky")saved.theme="glass";
      saved.clock??=false;saved.search??=false;saved.layout=2;
    }
    if(JSON.stringify(data)!==JSON.stringify(saved)){data=saved;render()}
  }
  ready=true;
});
function url(value) {
  const u = new URL(value);
  if (!["http:","https:"].includes(u.protocol) || u.username || u.password) throw Error();
  return u;
}
function icon(href,name,color,mark){
  const i=document.createElement("i");
  const host=url(href).hostname.replace(/^www\./,"");
  if(Object.hasOwn(aerisMarks,host)){
    i.innerHTML='<svg viewBox="0 0 66 66" aria-hidden="true">'+aerisMarks[host]+'</svg>';
  }else{
    i.style.color=color||"#3862d5";
    i.textContent=mark||name[0].toUpperCase();
  }
  return i;
}
function render(){
  $("header").hidden=data.clock===false;
  $("#search").hidden=data.search===false;
  $("#later").hidden=!(data.reading??!!data.read.length);
  for(const input of document.querySelectorAll("#settings input[type=checkbox]")){
    input.checked=input.name==="reading"?!$("#later").hidden:data[input.name]!==false;
  }
  for(const b of document.querySelectorAll("[data-bg]"))b.setAttribute("aria-pressed",String(data.theme===b.dataset.bg));
  $("#glass-control").hidden=data.theme!=="glass";
  $("#glass-level").value=data.glassLevel??20;
  previewGlass();
  tick();
  document.documentElement.dataset.theme = data.theme;
  for (const key of ["links","read"]) {
    const list = $("#"+key);
    list.replaceChildren();
    data[key].forEach(([name,href,color,mark],n)=>{
      const a = document.createElement("a");
      const i=icon(href,name,color,mark);
      a.href=url(href).href;
      a.append(i);
      if(key==="read"){
        a.className="card";
        const s=document.createElement("span");
        for (const [type,value] of [["b",name],["small",url(href).hostname]]) {
          const el=document.createElement(type); el.textContent=value; s.append(el);
        }
        a.append(s);
      } else {
        const label=document.createElement("span");
        label.textContent=name;
        a.append(label);
      }
      a.title=href;
      a.onclick=e=>{if(editing){e.preventDefault();openEditor(key,n)}};
      list.append(a);
    });
  }
  const plus=document.createElement("button");
  plus.innerHTML="<i>+</i><span>Добавить</span>";
  plus.onclick=()=>openEditor("links",data.links.length);
  $("#links").append(plus);
  $("#links").hidden=!data.links.length;
  $("#manage").hidden=!(data.links.length||data.read.length);
}
function previewGlass(){
  const level=$("#glass-level").valueAsNumber;
  $("#glass-value").textContent=level+"%";
  document.documentElement.style.setProperty("--glass-light",String(level/35));
}
$("#glass-level").oninput=previewGlass;
$("#glass-level").onchange=()=>{
  data.glassLevel=$("#glass-level").valueAsNumber;
  persist();
};
function persist(){
  try{const detail=JSON.stringify(data);
    if(!ready || detail.length>=60000)throw Error();
    document.dispatchEvent(new CustomEvent("aeris-save",{detail}))}catch{alert("Сохранение недоступно в этом окне")}
  render();
}
function openEditor(key,n){
  const item=data[key][n] || [];
  form.elements.label.value=item[0]||"";
  form.elements.url.value=item[1]||"";
  $("#remove").hidden=!item.length;
  $("#remove").onclick=()=>{data[key].splice(n,1);dialog.close();persist()};
  form.onsubmit=e=>{
    e.preventDefault();
    let href;
    try{const v=form.elements.url.value.trim();href=url(/^https?:/i.test(v)?v:"https://"+v).href}catch{return alert("Введите полный адрес http:// или https://")}
    const title=form.elements.label.value.trim();
    if(!title)return;
    if(key==="read")data.reading=true;
    data[key][n]=[title,href,...(href===item[1]?item.slice(2):[])];
    dialog.close();persist();
  };
  dialog.showModal();
}
$("#cancel").onclick=()=>dialog.close();

$("#save").onclick=()=>openEditor("read",data.read.length);
$("#addLink").onclick=()=>{$("#settings").hidePopover();openEditor("links",data.links.length)};
$("#manage").onclick=()=>{
  $("#settings").hidePopover();
  editing=!editing;
  document.body.classList.toggle("editing",editing);
  $("#edit").textContent=editing?"Готово":"Изменить";
  if(editing)$("#edit").removeAttribute("popovertarget");
  else $("#edit").setAttribute("popovertarget","settings");
};
$("#edit").onclick=e=>{if(editing){e.preventDefault();$("#manage").onclick()}};
$("#addRead").onclick=()=>{$("#settings").hidePopover();openEditor("read",data.read.length)};
for(const b of document.querySelectorAll("[data-bg]")){
  b.onclick=()=>{data.theme=b.dataset.bg;persist()};
}
for(const input of document.querySelectorAll("#settings input[type=checkbox]")){
  input.onchange=()=>{data[input.name]=input.checked;persist()};
}
$("#search").onsubmit=e=>{
  e.preventDefault();
  const text=$("#search input").value.trim();
  if(!text)return;
  if(/^https?:\/\//i.test(text)||/^[\p{L}\d.-]+\.[\p{L}\d-]+(:\d+)?([/?#]\S*)?$/u.test(text)){
    try{location.assign(url(/^https?:/i.test(text)?text:"https://"+text).href)}
    catch{alert("Проверьте адрес сайта")}
  }else location.assign("https://duckduckgo.com/?q="+encodeURIComponent(text));
};
function clock(){
  const now=new Date();
  $("time").textContent=now.toLocaleTimeString("ru",{hour:"2-digit",minute:"2-digit"});
  $("time").dataset.glass=$("time").textContent;
  $("#date").textContent=now.toLocaleDateString("ru",{weekday:"long",day:"numeric",month:"long"});
}
let timer;
function tick(){
  clearTimeout(timer);
  if(document.hidden||$("header").hidden)return;
  clock();timer=setTimeout(tick,60050-Date.now()%60000);
}
document.addEventListener("visibilitychange",tick);
render();
