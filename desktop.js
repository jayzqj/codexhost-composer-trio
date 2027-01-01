define({activate(api){
  const cache=new Map()
  const box=document.createElement('div')
  box.style.cssText='position:fixed;z-index:10000;display:none;align-items:center;gap:6px;padding:3px 8px;border-radius:9px;background:Canvas;color:CanvasText;box-shadow:0 1px 7px #7774;font:14px/22px system-ui;box-sizing:border-box;'
  const label=document.createElement('button')
  const count=document.createElement('span')
  function button(el,name,title,fn){
    el.type='button';el.title=title;el.textContent=name;el.tabIndex=-1
    el.style.cssText='font:inherit;color:inherit;background:none;border:0;cursor:pointer;white-space:nowrap;padding:0 2px;'
    el.onmousedown=e=>e.preventDefault()
    el.onclick=()=>{if(current())fn()}
    box.append(el)
  }
  button(label,'','Tab 填入',accept)
  label.style.cssText+='flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;text-align:left;opacity:.72;'
  button(document.createElement('button'),'‹','Alt+[',()=>move(-1))
  box.append(count)
  button(document.createElement('button'),'›','Alt+]',()=>move(1))
  button(document.createElement('button'),'↻','Alt+R 换一批',()=>run(true))
  button(document.createElement('button'),'×','Esc 收起',hide)
  const more=document.createElement('button')
  button(more,'…','同时显示三条',expand)
  box.insertBefore(more,box.lastChild)
  const list=document.createElement('div')
  list.style.cssText='position:fixed;display:none;z-index:10001;background:Canvas;color:CanvasText;box-sizing:border-box;padding:5px;border:1px solid #8884;border-radius:12px;box-shadow:0 4px 18px #0002;overflow:auto;font:14px/1.5 system-ui'
  const rows=[0,1,2].map(i=>{
    const b=document.createElement('button')
    b.type='button';b.tabIndex=-1
    b.style.cssText='padding:8px 10px;display:block;border:none;cursor:pointer;border-radius:7px;text-align:left;width:100%;font:inherit;color:inherit;white-space:normal;overflow-wrap:anywhere'
    b.onmousedown=e=>e.preventDefault()
    b.onclick=()=>{if(current()&&expanded){state.i=i;accept()}}
    list.append(b);return b
  })
  let expanded=false
  function expand(){if(state.items.length&&!state.msg){expanded=!expanded;paint()}}
  document.body.append(box,list)
  let editor,state,visible=false,auto=false,observed='',since=0,composing=false
  const shown=e=>e.getClientRects().length&&!e.closest('[hidden],[inert],[aria-hidden="true"]')
  let prefs={enabled:false,showManualTrigger:true,tabAccept:true,modelOverride:"",...{"key_generate":"Alt+G","key_prev":"Alt+[","key_next":"Alt+]","key_refresh":"Alt+R","key_undo":"Alt+Z","key_auto":"Alt+Shift+G","key_expand":"Alt+E","key_accept":"Tab","key_dismiss":"Esc"}}, saving=false
  const dock=document.createElement('span')
  dock.dataset.trioDock='true'
  dock.style.cssText='display:inline-flex;align-items:center;flex:none;gap:0;margin-inline:2px;vertical-align:middle;-webkit-app-region:no-drag'
  function tool(name,icon,fn){
    const b=document.createElement('button')
    b.type='button';b.setAttribute('aria-label',name)
    b.style.cssText='display:inline-flex;align-items:center;justify-content:center;color:inherit;background:transparent;border:none;border-radius:7px;padding:0;width:25px;height:26px;cursor:pointer;opacity:.8;position:relative'
    b.onmouseenter=()=>b.style.background='color-mix(in srgb,currentColor 9%,transparent)'
    b.onmouseleave=()=>b.style.background='transparent'
    b.onmousedown=e=>e.preventDefault()
    b.onclick=e=>{e.stopPropagation();fn()}
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path')
    for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:'18',height:'18',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v)
    path.setAttribute('d',icon);svg.append(path);b.append(svg);dock.append(b);return b
  }
  const star=tool('三条追问','M9 3 Q10 10 17 11 Q10 12 9 19 Q8 12 1 11 Q8 10 9 3 Z M18 2 V8 M15 5 H21 M15 18 H22 M15 22 H20',()=>{
    const el=input()
    if(!el){notice('请先清空草稿或完成当前审批，原内容已保留');return}
    el.focus({preventScroll:true})
    if(current())hide();else run(false)
  })
  const toggle=tool('自动生成三条建议','M6 9 H18 A3 3 0 0 1 18 15 H6 A3 3 0 0 1 6 9',toggleAuto)
  toggle.style.width='18px'
  toggle.setAttribute('role','switch')
  const dot=document.createElement('span')
  dot.style.cssText='position:absolute;top:9px;width:8px;height:8px;border-radius:50%;background:currentColor;box-shadow:0 0 0 1px Canvas'
  toggle.append(dot)
  const keyboard=tool('录制快捷键','M2 5 H22 V19 H2 Z M6 9 h1 m3 0 h1 m3 0 h1 m3 0 h.2 M6 12 h1 m3 0 h1 m3 0 h1 m3 0 h.2 M8 15 H16',openKeys)
  keyboard.title='录制快捷键'
  let panel
  const names={"generate":"生成或打开","prev":"上一条","next":"下一条","refresh":"换一批","undo":"回退","auto":"自动开关","expand":"展开或折叠三条","accept":"填入","dismiss":"收起"}
  function openKeys(){
    if(panel){panel.remove();panel=null;return}
    hide()
    const pane=panel=document.createElement('div')
    pane.setAttribute('role','dialog');pane.setAttribute('aria-label','录制快捷键')
    pane.style.cssText='position:fixed;z-index:10003;display:grid;gap:6px;grid-template-columns:1fr auto;align-items:center;padding:14px;background:Canvas;color:CanvasText;border:1px solid #8884;border-radius:14px;box-shadow:0 8px 40px #0002;width:min(320px,94vw);box-sizing:border-box;max-height:80vh;overflow:auto;font:13px/1.4 system-ui'
    const pos=keyboard.getBoundingClientRect()
    pane.style.left=Math.max(4,Math.min(pos.left-90,window.innerWidth-326))+'px'
    pane.style.bottom=Math.max(4,Math.min(window.innerHeight-pos.top+8,window.innerHeight*.18))+'px'
    const title=document.createElement('strong'),info=document.createElement('div')
    title.textContent='录制快捷键'
    info.style.cssText='grid-column:1/-1;opacity:.8';info.setAttribute('role','status')
    info.textContent='点按键名后直接按组合键，点击别处取消。'
    pane.append(title)
    function make(name,fn){
      const btn=document.createElement('button');btn.type='button';btn.textContent=name
      btn.style.cssText='border:1px solid #8885;color:inherit;background:transparent;border-radius:6px;padding:4px 9px;cursor:pointer;font:inherit'
      btn.onclick=fn;pane.append(btn);return btn
    }
    make('关闭',openKeys);pane.append(info)
    for(const [action,name] of Object.entries(names)){
      const k='key_'+action
      const caption=document.createElement('span');caption.textContent=name;pane.append(caption)
      const b=make(prefs[k]||'off',()=>{
        if(saving)return
        b.focus();b.textContent='请按键…';b.dataset.record='yes'
        info.textContent='退格键禁用，Esc 取消（收起操作可录 Esc）'
      })
      b.dataset.action=action
      b.onblur=()=>{delete b.dataset.record;b.textContent=prefs[k]||'off'}
      b.onkeydown=async e=>{
        if(!b.dataset.record)return
        e.preventDefault();e.stopImmediatePropagation()
        if(e.repeat||e.isComposing||saving||/^(Control|Shift|Alt|Meta)/.test(e.code))return
        if(e.code==='Escape'&&action!=='dismiss'){b.blur();return}
        const mods=['Ctrl','Alt','Shift','Meta'].filter(m=>e[m.toLowerCase()+'Key'])
        const display=e.code.replace(/^Key|^Digit/,'').replace('Escape','Esc').replace('BracketLeft','[').replace('BracketRight',']')
        const value=e.code==='Backspace'?'off':[...mods,display].join('+')
        const code=chord(value.toLowerCase().split('+'))
        if(value!=='off'&&!code){info.textContent='请用修饰键组合，或 F 键、方向键、Tab';return}
        const conflict=code&&Object.keys(names).find(a=>a!==action&&chord(prefs['key_'+a].trim().toLowerCase().split(/\s*\+\s*/))===code)
        if(conflict){info.textContent='已用于「'+names[conflict]+'」，请换一组';return}
        saving=true;delete b.dataset.record
        const next={...prefs,[k]:value}
        if(action==='accept')next.tabAccept=value!=='off'
        try{
          await api.storage.set(next);update(next);info.textContent='已保存 · '+name+'  '+value
        }catch{info.textContent='保存失败，已保留原快捷键'}
        finally{saving=false;b.textContent=prefs[k]||'off'}
      }
    }
    document.body.append(pane)
  }
  let toast,toastTimer
  function notice(text){
    toast?.remove();clearTimeout(toastTimer)
    toast=document.createElement('div');toast.textContent=text;toast.setAttribute('role','status')
    toast.style.cssText='position:fixed;bottom:20%;left:50%;transform:translateX(-50%);background:Canvas;color:CanvasText;border-radius:9px;box-shadow:0 2px 14px #7774;padding:8px 12px;z-index:10001;pointer-events:none;font:13px system-ui'
    document.body.append(toast);toastTimer=setTimeout(()=>toast.remove(),2400)
  }
  function composer(){
    const es=[...document.querySelectorAll('[data-codex-composer][contenteditable="true"],[data-codex-composer-root] .ProseMirror[contenteditable="true"]')].filter(shown)
    if(es.length!==1)return
    if(!es[0].closest('[data-dot-composer="true"]'))return es[0]
  }
  function mount(){
    const root=prefs.showManualTrigger&&composer()?.closest('[data-codex-composer-root]')
    if(!root){dock.remove();return}
    const foot=root.querySelector('[data-composer-footer-responsive],[class*="ComposerFooter-"],[data-composer-rows]')||root
    const direct=root.querySelector('[data-composer-navigation-target="permissions"]')
    const buttons=direct&&shown(direct)?[]:[...foot.querySelectorAll('button,[role="button"]')].filter(b=>!dock.contains(b)&&shown(b)&&!b.closest('[contenteditable="true"]'))
    const target=(direct&&shown(direct)?direct:null)||buttons.find(b=>/^(自定义|自訂|自訂義|Custom|默认权限|預設權限|Default permissions|完全访问权限|Full access|只读|Read.only)$/i.test(b.textContent.trim()))||
      buttons.find(b=>/更改权限|更改權限|Change permissions/i.test(b.getAttribute('aria-label')||b.title||''))||
      buttons.find(b=>/^\d{1,3}%$/.test(b.textContent.trim()))
    if(!target){dock.remove();return}
    let anchor=target
    while(anchor.parentElement&&anchor.parentElement!==foot&&anchor.parentElement!==root){
      const parent=anchor.parentElement
      if(parent.contains(dock)&&dock.previousElementSibling===anchor)break
      if(parent.querySelectorAll('button,[role="button"]').length>1)break
      if(/flex|grid/.test(getComputedStyle(parent).display)&&parent.children.length>1)break
      anchor=parent
    }
    if(anchor.nextElementSibling!==dock)anchor.after(dock)
  }
  function update(values){
    if(api.signal.aborted)return
    for(const k of Object.keys(prefs))if(typeof values?.[k]===typeof prefs[k])prefs[k]=values[k]
    if(auto!==prefs.enabled){auto=prefs.enabled;observed='';since=0;if(!auto)hide()}
    bindKeys()
    star.title='三条追问 · 生成 '+hint('generate')+' · 换一批 '+hint('refresh')
    box.children[1].title='上一条 '+hint('prev')
    box.children[3].title='下一条 '+hint('next')
    box.children[4].title='换一批 '+hint('refresh')
    box.lastChild.title='收起 '+hint('dismiss')
    if(visible)paint()
    toggle.title=auto?'自动生成已开启 · 点击关闭':'自动生成已关闭 · 点击开启（可能计费）'
    toggle.setAttribute('aria-checked',String(auto))
    toggle.style.color=auto?'#279963':'inherit';dot.style.left=auto?'10px':'0px'
    mount()
  }
  async function toggleAuto(){
    if(saving)return
    saving=true
    try{
      const next={...prefs,enabled:!auto}
      await api.storage.set(next)
      if(api.signal.aborted)return
      update(next);notice(auto?'已开启自动生成 · 将调用 Magpie':'已关闭自动生成 · 仍可点击星光手动生成')
    }catch{if(!api.signal.aborted)notice('无法保存，自动生成状态未改变')}
    finally{saving=false}
  }
  function input(){
    const el=composer()
    if(!el)return
    const root=el.closest('[data-codex-composer-root]')||el
    if(root.matches('[data-dot-composer="true"]')||root.querySelector('[data-codex-composer-request],[data-codex-composer-request-navigation]')||el.textContent.replace(/[\u200b\ufeff]/g,'')||el.querySelector('img,[contenteditable="false"]'))return
    return el
  }
  function context(){
    const turns=[...document.querySelectorAll('[data-turn-key],[data-octane-turn]')].filter(shown)
    const turn=turns.at(-1)
    const scope=turn||document
    const final=[...scope.querySelectorAll('[data-local-conversation-final-assistant]:not([data-local-conversation-final-assistant="false"]),[data-final-response]:not([data-final-response="false"])')].filter(shown).at(-1)
    if(!final||scope.querySelector('[data-turn-finishing="true"]'))return
    const bubble=[...scope.querySelectorAll('[data-user-message-bubble]')].filter(shown).at(-1)
    if(bubble && !(bubble.compareDocumentPosition(final)&4))return
    const user=(bubble?.innerText||'').trim().slice(-800)
    const answer=(final.innerText||'').trim().slice(-2400)
    if(!answer)return
    const id=turn?.getAttribute('data-turn-key')||turn?.getAttribute('data-octane-turn')||final.getAttribute('data-transcript-key')
    const root=composer()?.closest('[data-codex-composer-root]')
    const picker=root?.querySelector('[data-composer-model-picker]')||root
    const labels=[...picker?.querySelectorAll('[data-model-selection-label]')||[]]
    const selected=(labels.find(shown)||labels[0])?.getAttribute('data-model-selection-label')?.trim()||''
    const override=prefs.modelOverride.trim()
    const threadId=(location.pathname+location.hash).match(/\/local\/([0-9a-f-]{36})(?:[/?#]|$)/i)?.[1]||''
    return {key:JSON.stringify([location.pathname,location.hash,id,user,answer,override,override?'':selected]),user,answer,id,selected,override,threadId}
  }
  function hide(){visible=false;expanded=false;list.style.display='none';box.style.display='none'}
  function current(){
    if(!visible||composing||editor!==input()||document.activeElement!==editor||context()?.key!==state.key){hide();return false}
    return true
  }
  function paint(){
    if(!current())return
    const r=editor.getBoundingClientRect(),s=state
    const item=s.items[s.i]
    label.textContent=s.msg||item||'点击 ↻ 重试'
    label.title=s.msg||item+' · 点击填入 '+(prefs.tabAccept?hint('accept'):'')+' · '+(s.model||'')+' · 中'
    more.disabled=!!s.msg||!item
    more.title=(expanded?'折叠':'同时显示三条')+' '+hint('expand')
    more.setAttribute('aria-expanded',String(expanded&&!more.disabled))
    if(expanded&&!more.disabled){
      Object.assign(list.style,{display:'block',left:r.left+'px',width:r.width+'px',bottom:(window.innerHeight-r.top+9)+'px',maxHeight:Math.max(0,r.top-18)+'px'})
      rows.forEach((b,i)=>{
        const value=(i+1)+'   '+s.items[i]
        if(b.textContent!==value)b.textContent=value
        b.style.background=s.i===i?'color-mix(in srgb,currentColor 9%,transparent)':'transparent'
        b.title='点击填入第 '+(i+1)+' 条'
      })
    }else list.style.display='none'
    count.textContent=item?(s.i+1)+'/3':'—'
    Object.assign(box.style,{display:'flex',left:r.left+'px',width:r.width+'px',top:Math.max(0,r.top-3)+'px'})
  }
  function move(d){if(!state.busy&&state.items.length){state.i=(state.i+d+3)%3;state.msg='';paint()}}
  function accept(){
    if(!current()||state.msg||!state.items.length)return
    const value=state.items[state.i]
    hide()
    if(!document.execCommand('insertText',false,value)&&!editor.textContent){
      visible=true;state.msg='填入失败，请点击 × 退出';paint()
    }
  }
  async function run(force){
    const el=input()
    if(!el||document.activeElement!==el||composing)return
    const c=context()
    if(!c){
      hide()
      notice('未识别到末轮回答，请滚动到底部并等回复完成');return
    }
    editor=el;visible=true;observed=c.key;since=0
    const s=state=cache.get(c.key)||{key:c.key,items:[],i:0,history:[]}
    cache.delete(c.key);cache.set(c.key,s)
    if(cache.size>32)cache.delete(cache.keys().next().value)
    if(s.busy||(!force&&s.items.length)){paint();return}
    s.busy=true;s.msg='正在生成三条追问…';paint()
    try{
      const result=await api.backend.invoke('generate',{user:c.user,answer:c.answer,previous:s.items,override:c.override,selected:c.selected,threadId:c.threadId})
      if(result?.items?.length===3){
        if(s.items.length)s.history=[s.items,...s.history].slice(0,3)
        s.model=result.model;s.items=result.items;s.i=0;s.msg=''
      }else s.msg=result?.error||'生成失败，点击 ↻ 重试'
    }catch{s.msg='后端未响应，点击 ↻ 重试'}
    finally{s.busy=false;if(s===state&&visible)paint()}
  }
  const defaults={"generate":"Alt+G","prev":"Alt+[","next":"Alt+]","refresh":"Alt+R","undo":"Alt+Z","auto":"Alt+Shift+G","expand":"Alt+E","accept":"Tab","dismiss":"Esc"}
  const shortcuts=new Map()
  const aliases={'[':'bracketleft',']':'bracketright',esc:'escape',left:'arrowleft',right:'arrowright',up:'arrowup',down:'arrowdown',',':'comma','.':'period','/':'slash',';':'semicolon','-':'minus','=':'equal'}
  function chord(parts){
    let key=parts.pop()
    key=aliases[key]||key
    if(/^[a-z]$/.test(key))key='key'+key
    if(/^\d$/.test(key))key='digit'+key
    if(!/^(key[a-z]|digit\d|f(?:[1-9]|1\d|2[0-4])|tab|escape|space|arrow(left|right|up|down)|bracket(left|right)|comma|period|slash|semicolon|minus|equal)$/.test(key))return
    if(parts.some(x=>!['ctrl','alt','shift','meta'].includes(x))||new Set(parts).size!==parts.length)return
    if(!parts.some(x=>x!=='shift')&&!/^(tab|escape|f\d+|arrow\w+)$/.test(key))return
    return [...parts.sort(),key].join('+')
  }
  function hint(action){return [...shortcuts.values()].includes(action)?prefs['key_'+action]:''}
  function bindKeys(){
    shortcuts.clear()
    const duplicates=new Set(),invalid=[]
    for(const action of Object.keys(defaults)){
      const raw=prefs['key_'+action].trim().toLowerCase()
      if(!raw||raw==='off'||(action==='accept'&&!prefs.tabAccept))continue
      const code=chord(raw.split(/\s*\+\s*/))
      if(!code){invalid.push(raw);continue}
      if(shortcuts.has(code)||duplicates.has(code)){
        duplicates.add(code);shortcuts.delete(code);invalid.push(raw);continue
      }
      shortcuts.set(code,action)
    }
    if(invalid.length)notice('已停用无效或重复快捷键：'+invalid.join('、'))
  }
  function key(e){
    if(panel?.contains(e.target))return
    if(e.isComposing||composing||e.defaultPrevented||e.getModifierState?.('AltGraph'))return
    const parts=['ctrl','alt','shift','meta'].filter(m=>e[m+'Key'])
    const action=shortcuts.get(chord([...parts,(e.code||e.key||'').toLowerCase()]))
    if(!action||e.target!==input())return
    const active=current()
    let fn
    if(action==='auto')fn=toggleAuto
    if(action==='generate')fn=()=>run(false)
    if(action==='refresh')fn=()=>run(true)
    if(active){
      if(action==='dismiss')fn=hide
      if(!state.busy&&state.items.length){
        if(action==='prev')fn=()=>move(-1)
        if(action==='next')fn=()=>move(1)
        if(action==='accept'&&!state.msg)fn=accept
        if(action==='expand'&&!state.msg)fn=expand
        if(action==='undo'&&state.history.length)fn=()=>{
          state.items=state.history.shift();state.i=0;state.msg='';paint()
        }
      }
    }
    if(fn){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)fn()}
  }
  const opts={capture:true,signal:api.signal}
  window.addEventListener('pointerdown',e=>{if(panel&&!panel.contains(e.target)&&!keyboard.contains(e.target))openKeys()},opts)
  api.track(()=>panel?.remove())
  window.addEventListener('keydown',key,opts)
  window.addEventListener('compositionstart',()=>{composing=true;hide()},opts)
  window.addEventListener('compositionend',()=>{composing=false},opts)
  window.addEventListener('beforeinput',hide,opts)
  window.addEventListener('blur',hide,opts)
  update({})
  if(api.storage){
    api.track(api.storage.onChange(update))
    api.storage.get().then(update).catch(()=>notice('设置读取失败，默认手动生成'))
  }
  const timer=setInterval(()=>{
    mount()
    if(visible)paint()
    if(!auto||composing||document.hidden||!document.hasFocus()||document.activeElement!==input())return
    const c=context()
    if(!c?.id)return
    if(c.key!==observed){observed=c.key;since=Date.now()}
    else if(since&&Date.now()-since>1300){since=0;run(false)}
  },350)
  api.track(()=>{clearInterval(timer);clearTimeout(toastTimer);toast?.remove();dock.remove();hide();list.remove();box.remove();cache.clear()})
}})

