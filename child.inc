    if(event.type==="DOMDocElementInserted" && ["about:home","about:newtab"].includes(this.document.documentURI)){
      const theme=Services.cpmm.sharedData.get("aeris.startTheme");
      if(theme&&!this.document.nodePrincipal.originAttributes.privateBrowsingId)
        this.document.documentElement.dataset.theme=theme;
    }
    if (event.type === "DOMContentLoaded" && ["about:home","about:newtab"].includes(this.document.documentURI)) {
      const doc=this.document;
      const win=this.contentWindow;
      this.sendQuery("AerisLayout").then(shift=>{
        if(this.document===doc)doc.documentElement.style.setProperty("--shelf-shift",shift+"px");
      });
      // Only trusted mouse gestures on empty areas of the built-in page.
      let grab=null,frame=0;
      doc.addEventListener("pointerdown",e=>{
        if(!e.isTrusted||e.button!==0||e.pointerType!=="mouse"||
          e.target.closest("a,button,form,dialog,footer,#settings,[contenteditable]")||
          doc.querySelector("dialog[open],:popover-open"))return;
        e.target.setPointerCapture(e.pointerId);
        grab={id:e.pointerId,x:e.screenX,y:e.screenY};
        e.preventDefault();
        this.sendAsyncMessage("AerisGrab");
      });
      doc.addEventListener("pointermove",e=>{
        if(!grab||!e.isTrusted||e.pointerId!==grab.id||e.buttons!==1)return;
        grab.dx=e.screenX-grab.x;
        grab.dy=e.screenY-grab.y;
        if(!frame)frame=win.requestAnimationFrame(()=>{
          frame=0;
          if(grab)this.sendAsyncMessage("AerisMove",[grab.dx,grab.dy]);
        });
      });
      doc.addEventListener("lostpointercapture",()=>{grab=null});
      const load=async()=>{
        const value=await this.sendQuery("AerisRead");
        if(this.document===doc && value) doc.dispatchEvent(new win.CustomEvent("aeris-data",{detail:value}));
      };
      doc.addEventListener("aeris-save",e=>{
        if(typeof e.detail==="string" && e.detail.length<60000)
          this.sendAsyncMessage("AerisWrite",e.detail);
      },{wantUntrusted:true});
      doc.addEventListener("visibilitychange",()=>{if(!doc.hidden)load()});
      await load();
    }
