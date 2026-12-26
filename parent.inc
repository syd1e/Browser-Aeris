    if(message.name==="AerisGrab"||message.name==="AerisMove"){
      const bc=this.browsingContext,browser=bc.top.embedderElement;
      const win=browser?.ownerGlobal;
      if(!win||bc!==bc.top||bc.currentWindowGlobal!==this.manager||
         !["about:newtab","about:home"].includes(this.manager.documentURI.spec)||
         win.gBrowser?.selectedBrowser!==browser||win.windowState!==win.STATE_NORMAL)return;
      if(message.name==="AerisGrab"){
        this.aerisOrigin=[win.screenX,win.screenY];
      }else if(this.aerisOrigin){
        const [dx,dy]=message.data;
        if(Number.isFinite(dx)&&Number.isFinite(dy))
          win.moveTo(this.aerisOrigin[0]+dx,this.aerisOrigin[1]+dy);
      }
      return;
    }
    if(message.name==="AerisLayout"){
      const browser=this.browsingContext.top.embedderElement;
      return browser?.ownerDocument.getElementById("aeris-shelf")?.aerisShift||0;
    }
    if (message.name === "AerisRead" || message.name === "AerisWrite") {
      const bc=this.browsingContext;
      if (bc!==bc.top || bc.currentWindowGlobal!==this.manager ||
          !["about:newtab","about:home"].includes(this.manager.documentURI.spec) ||
          this.manager.documentPrincipal.originAttributes.privateBrowsingId) return "";
      if (message.name==="AerisRead") return Services.prefs.getStringPref("aeris.page","{}");
      const raw=message.data;
      if(typeof raw!=="string" || raw.length>=60000) return;
      const obj=JSON.parse(raw);
      if(!["glass","night","sky","plain","dawn"].includes(obj.theme))return;
      for(const rows of [obj.links,obj.read]){
        if(!Array.isArray(rows) || !rows.every(row=>Array.isArray(row) && row.length>=2 &&
           row.every(v=>typeof v==="string") && /^https?:\/\//i.test(row[1])))return;
      }
      Services.prefs.setStringPref("aeris.page",raw);
      return;
    }
