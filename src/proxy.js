"use strict";
const AerisProxy = (() => {
  const prefs=Services.prefs;
  const key="aeris.proxy.state";
  const get=()=>JSON.parse(prefs.getStringPref(key,'{"active":false,"server":"","except":[]}'));
  const $=id=>document.getElementById("ap-"+id);
  const dialog=()=>document.getElementById("aeris-proxy-dialog");
  function host(text){
    if (!/^(?:[\p{L}\p{M}\d.-]+|\[[a-f\d:.]+\])$/iu.test(text)) throw Error("Проверьте адрес хоста.");
    const h=new URL("http://"+text).hostname.toLowerCase().replace(/\.$/,"");
    if(!h || h.length>253 || (!h.startsWith("[") && h.split(".").some(l=>!l || l.length>63 || /^-|-$/.test(l))))throw Error("Некорректное имя сервера.");
    return h;
  }
  function parse(value){
    const match=/^(?:(http|socks5):\/\/)?([^\s/@?#]+):(\d{1,5})\/?$/i.exec(value.trim());
    if(!match || +match[3]<1 || +match[3]>65535)throw Error("Введите http://хост:порт или socks5://хост:порт без логина и пароля.");
    const [,scheme="http",raw,p]=match;
    return {protocol:scheme.toLowerCase(),name:host(raw),port:Number(p)};
  }
  function exceptions(value){
    const items=[...new Set(value.split(/[\s,;]+/).filter(Boolean).map(s=>{
      const h=host(s);
      if(h.startsWith("[") || (!h.includes(".") && h!=="localhost"))throw Error("Для исключения укажите полное имя сайта или IPv4.");
      if(h!=="localhost" && !/^\d+\.\d+\.\d+\.\d+$/.test(h) && Services.eTLD.getPublicSuffixFromHost(h)===h)
        throw Error("Нельзя исключать целую доменную зону.");
      return h;
    }))];
    // Drop redundant entries so that restoring a parent also restores its subdomains.
    return items.filter(h=>!items.some(d=>h!==d && h.endsWith("."+d)));
  }
  function settings(server,except){
    const {protocol,name,port}=parse(server);
    const socks=protocol==="socks5";
    const addr=name.replace(/^\[|\]$/g,"");
    return {
      "media.peerconnection.ice.proxy_only":true,
      "network.proxy.failover_direct":false,
      "network.proxy.share_proxy_settings":false,
      "network.proxy.socks_version":5,
      "network.proxy.socks_remote_dns":true,
      "network.proxy.socks5_remote_dns":true,
      "network.proxy.socks":socks?addr:"",
      "network.proxy.socks_port":socks?port:0,
      "network.proxy.http":socks?"":addr,
      "network.proxy.http_port":socks?0:port,
      "network.proxy.ssl":socks?"":addr,
      "network.proxy.ssl_port":socks?0:port,
      "network.proxy.no_proxies_on":except.join(", "),
      "network.proxy.type":1
    };
  }
  function read(k,effective=false){
    return (effective || prefs.prefHasUserValue(k))?({32:()=>prefs.getStringPref(k),64:()=>prefs.getIntPref(k),128:()=>prefs.getBoolPref(k)})[prefs.getPrefType(k)]():null;
  }
  function set(k,v){
    if(v===null)prefs.clearUserPref(k);
    else if(typeof v==="number")prefs.setIntPref(k,v);
    else if(typeof v==="boolean")prefs.setBoolPref(k,v);
    else prefs.setStringPref(k,v);
  }
  function apply(server,list,active=true){
    const prev=get(), except=exceptions(list);
    const {name,protocol,port}=parse(server);
    const values=settings(server,except), keys=Object.keys(values);
    if(keys.some(k=>prefs.prefIsLocked(k)))throw Error("Настройки сети заблокированы политикой.");
    const old=Object.fromEntries(keys.map(k=>[k,read(k)]));
    const backup=prev.active?prev.backup:old;
    const state={server:protocol+"://"+name+":"+port,except,active,backup:active?backup:null};
    const original=prefs.getStringPref(key,"");
    try{
      // Keep requests on a closed loopback endpoint during manual proxy changes.
      if(prev.active){
        for(const t of ["http","ssl"]){
          set("network.proxy."+t,"127.0.0.1");set("network.proxy."+t+"_port",1);
        }
      }
      for(const k of keys)set(k,active?values[k]:backup[k]);
      prefs.setStringPref(key,JSON.stringify(state));
      prefs.savePrefFile(null);
    }catch(error){
      for(const k of keys)set(k,old[k]);
      if(original)prefs.setStringPref(key,original);else prefs.clearUserPref(key);
      throw Error("Не удалось применить настройки сети.");
    }
    Services.obs.notifyObservers(null,"net:prune-all-connections");
  }
  function open(){
    const state=get();
    $("server").value=state.server;
    $("exclude").value=state.except.join("\n");
    $("off").hidden=!state.active;
    $("apply").textContent=state.active?"Применить":"Включить";
    $("status").textContent=state.active?"Включён для новых соединений":"Действуют прежние настройки сети";
    $("error").textContent="";
    dialog().showModal();
    $("server").focus();
  }
  function init(button){
    $("form").onsubmit=e=>{
      e.preventDefault();
      try{
        const list=$("exclude").value;
        const old=get();
        if(exceptions(list).some(h=>!old.active || !old.except.includes(h)) && !Services.prompt.confirm(window,"Подключение напрямую","Сайты в исключениях и их поддомены увидят ваш IP. Продолжить?"))return;
        apply($("server").value,list);dialog().close();
      }catch(err){$("error").textContent=err.message}
    };
    $("cancel").onclick=()=>dialog().close();
    $("off").onclick=()=>{
      if(!Services.prompt.confirm(window,"Отключить прокси?","Будут восстановлены прежние настройки сети. Сайты могут увидеть ваш IP."))return;
      try{const state=get();apply(state.server,state.except.join(","),false);dialog().close()}
      catch(err){$("error").textContent=err.message}
    };
    function update(){
      const state=get();
      const uri=gBrowser.currentURI;
      let label="Aeris", info="Прокси, вкладки и память";
      if(state.active){
        label="Aeris · Прокси";
        info="Настроен "+state.server;
        if(!Object.entries(settings(state.server,state.except)).every(([k,v])=>read(k,true)===v)){
          label="Aeris · Проверьте сеть";
          info="Параметры сети изменились. Проверьте прокси.";
        }else if(uri && ["http","https"].includes(uri.scheme)){
          const h=uri.asciiHost.toLowerCase();
          if(h==="localhost" || h.endsWith(".localhost") || /^127\./.test(h) || h==="::1" ||
            state.except.some(d=>h===d||h.endsWith("."+d))){
            label="Aeris · Напрямую";
            info="Для "+h+" прокси не используется";
          }
        }
      }
      button.setAttribute("label",label);
      button.setAttribute("tooltiptext",info);
    }
    const progress={onLocationChange:update};
    gBrowser.addProgressListener(progress);
    update();prefs.addObserver(key,update);
    window.addEventListener("unload",()=>{
      prefs.removeObserver(key,update);
      gBrowser.removeProgressListener(progress);
    },{once:true});
  }
  function menu(item){
    const state=get();
    item(state.active?"Прокси · "+state.server:"Настроить прокси…",open);
    const uri=gBrowser.currentURI;
    if(!state.active || !["http","https"].includes(uri.scheme))return;
    const h=uri.asciiHost.toLowerCase().replace(/\.$/,"");
    if(!h.includes(".") || h.includes(":") || h.startsWith("127."))return;
    const bypass=state.except.find(d=>h===d||h.endsWith("."+d));
    item((bypass?"Вернуть прокси для ":"Без прокси для ")+(bypass||h),()=>{
      const d=bypass||h;
      const note=bypass?"Убрать исключение для "+d+" и всех его поддоменов?":d+" и все его поддомены увидят ваш IP. Разрешить прямое соединение?";
      if(!Services.prompt.confirm(window,"Маршрут сайта",note+" Обновите страницу после изменения."))return;
      try{
        const list=bypass?state.except.filter(v=>v!==d):[...state.except,h];
        apply(state.server,list.join(","));
      }catch(e){Services.prompt.alert(window,"Прокси",e.message)}
    });
  }
  return {init,menu,apply,open,get};
})();
