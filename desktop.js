define({activate(api){
  const cache=new Map()
  let prefs={"showManualTrigger":true,"enabled":false,"tabAccept":true,"modelOverride":"","key_generate":"Alt+G","key_refresh":"Alt+R","key_undo":"Alt+Z","key_auto":"Alt+Shift+G","key_accept":"Tab","key_dismiss":"Esc","effort":"medium","count":"3","guidance":""}
  const names={generate:'打开或收起建议',refresh:'换一批',undo:'上一批',auto:'自动生成开关',accept:'填入建议',dismiss:'收起面板'}
  const levels={low:'低',medium:'中',high:'高',xhigh:'超高'}
  let saving=false,view='',editor,state,idx=0,observed='',since=0,composing=false,models=[],confirmDraft=null
  const shown=e=>e.getClientRects().length&&!e.closest('[hidden],[inert],[aria-hidden="true"]')
  function node(tag,parent,cls='',text=''){
    const n=document.createElement(tag);n.className=cls;n.textContent=text;parent.append(n);return n
  }
  const dock=node('span',document.body)
  dock.dataset.trioDock='true';dock.style.cssText='display:inline-flex;flex:none;align-items:center;margin-inline:2px;-webkit-app-region:no-drag'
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

  const star=tool('追问建议','M9 3 Q10 10 17 11 Q10 12 9 19 Q8 12 1 11 Q8 10 9 3 Z M18 2 V8 M15 5 H21 M15 18 H22 M15 22 H20',toggle)
  star.style.width='28px';star.onmouseleave=()=>star.style.background=view?'#8882':'transparent'
  star.setAttribute('aria-haspopup','dialog')
  const box=node('div',document.body)
  box.setAttribute('role','dialog');box.setAttribute('aria-label','追问建议')
  box.style.cssText='display:none;position:fixed;z-index:10001;box-sizing:border-box;pointer-events:auto'
  const shadow=box.attachShadow({mode:'open'})
  node('style',shadow,'',`
  :host{color-scheme:inherit}
  *{box-sizing:border-box}
  section{font:14px/1.5 system-ui,"Microsoft YaHei",sans-serif;color:CanvasText;background:Canvas;--soft:color-mix(in srgb,CanvasText 10%,transparent);--sub:color-mix(in srgb,CanvasText 68%,Canvas);--hover:color-mix(in srgb,#78a3d6 13%,Canvas);border:1px solid var(--soft);border-radius:18px;box-shadow:0 6px 24px #0001,0 2px 5px #00000006;padding:8px;overflow:auto;max-height:inherit;overscroll-behavior:contain}
  button,select,textarea,input{font:inherit;color:inherit;background:none;border:0;border-radius:9px;min-width:0}
  button,select{cursor:pointer;display:flex;align-items:center;gap:7px;min-height:32px;padding:5px 9px;text-align:left}
  button:hover,button.active,select:hover{background:var(--hover)}
  button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:2px solid #548acf;outline-offset:-2px}
  button:disabled{opacity:.42;cursor:default}
  header,.row{display:flex;align-items:center;gap:6px;padding:4px 6px;min-height:42px}
  header{font-size:13px;color:var(--sub);flex-wrap:wrap}
  strong{font-size:15px;color:CanvasText;font-weight:600}
  .grow{flex:1;min-width:0;overflow-wrap:anywhere}
  .option,.entry{width:100%;min-height:43px;gap:12px;padding:9px 13px;overflow-wrap:anywhere;white-space:normal}
  .entry,.row{justify-content:space-between;padding-inline:13px}
  .option svg,.entry svg,small,select,.note{color:var(--sub)}
  svg{flex:none}
  .option:not(.active):not(:hover):not(:focus-visible) svg:last-child{visibility:hidden}
  .separator{width:1px;height:18px;background:var(--soft)}
  hr{border:0;border-top:1px solid var(--soft);margin:5px 13px}
  select,.value{max-width:65%;text-overflow:ellipsis;overflow:hidden;white-space:nowrap}
  option{color:CanvasText;background:Canvas}
  input,textarea,.key{border:1px solid var(--soft);padding:7px 10px}
  input,textarea{display:block;width:calc(100% - 20px);margin:6px 10px}
  .note{font-size:13px;padding:7px 12px}
  .switch{border-radius:14px;min-height:24px;width:42px;padding:3px;background:#8888}
  .switch[aria-checked=true]{background:#309a6a;justify-content:end}
  .switch:after{content:"";background:white;width:18px;height:18px;border-radius:50%}
  .model{display:block;width:100%;padding:8px 12px;overflow-wrap:anywhere}
  small{font-size:12px;display:block}
  @media(max-width:480px){header button{padding:4px;gap:2px}header{gap:2px}.option{gap:6px}}
  `)
  const pane=node('section',shadow)
  const paths={star:'M9 3Q10 10 17 11Q10 12 9 19Q8 12 1 11Q8 10 9 3Z M18 2V8M15 5H21',undo:'M9 5L3 11L9 17M3 11H15A5 5 0 0 1 15 21H12',refresh:'M20 9A8 8 0 1 0 20 15M20 3V9H14',gear:'M10 2H14L15 5L18 6L21 6L23 10L20 12L21 15L21 18L17 21L14 20L12 22L8 21L7 18L3 17L2 13L4 10L3 7L7 4L9 5Z M16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12',arrow:'M5 19L19 5M6 5H19V18',enter:'M20 5V14H4M9 9L4 14L9 19',back:'M15 5L8 12L15 19',right:'M9 5L16 12L9 19',close:'M5 5L19 19M5 19L19 5',keys:'M2 5H22V19H2Z M6 9h1m3 0h1m3 0h1m3 0h.2M6 12h1m3 0h1m3 0h1m3 0h.2M8 15H16',sliders:'M3 7H8M14 7H21M3 17H12M18 17H21M14 7a3 3 0 1 1-6 0a3 3 0 1 1 6 0M18 17a3 3 0 1 1-6 0a3 3 0 1 1 6 0',db:'M4 6a8 3 0 1 0 16 0a8 3 0 1 0-16 0V18a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0'}
  function icon(parent,key){
    const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path')
    for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:17,height:17,fill:'none',stroke:'currentColor','stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true}))s.setAttribute(k,v)
    p.setAttribute('d',paths[key]);s.append(p);parent.append(s)
  }
  function btn(parent,label,fn,pic='',cls='',only=false){
    const b=node('button',parent,cls);b.type='button';b.title=label;b.setAttribute('aria-label',label)
    if(pic)icon(b,pic)
    if(!only)node('span',b,'grow',label)
    b.onclick=fn;b.onmousedown=e=>{if(view==='list')e.preventDefault()}
    return b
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
    return {key:JSON.stringify([location.pathname,location.hash,id,user,answer,prefs.count,prefs.effort,prefs.guidance,override,override?'':selected]),user,answer,id,selected,override,threadId}
  }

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


  function bindKeys(){
    shortcuts.clear()
    const seen=new Set()
    for(const a of Object.keys(names)){
      const k=chord(prefs['key_'+a].trim().toLowerCase().split(/\s*\+\s*/))
      if(!k||a==='accept'&&!prefs.tabAccept)continue
      if(seen.has(k))shortcuts.delete(k);else shortcuts.set(k,a)
      seen.add(k)
    }
  }
  function update(values){
    if(api.signal.aborted)return
    for(const k of Object.keys(prefs))if(typeof values?.[k]===typeof prefs[k])prefs[k]=values[k]
    if(!Object.hasOwn(levels,prefs.effort))prefs.effort='medium'
    if(!/^[1-5]$/.test(prefs.count))prefs.count='3'
    bindKeys()
    star.title='追问建议 · '+(prefs.enabled?'自动生成已开':'手动生成')+' · '+prefs.key_generate
    star.setAttribute('aria-expanded',String(!!view))
    mount()
  }
  async function save(delta,after){
    if(saving)return
    saving=true
    try{
      const next={...prefs,...delta}
      await api.storage.set(next)
      if(api.signal.aborted)return
      update(next);if(view)after?.()
    }catch{notice('保存失败，请重试');if(view==='settings')settings()}
    finally{saving=false}
  }
  function close(){
    view='';confirmDraft=null;box.style.display='none';star.setAttribute('aria-expanded','false');star.onmouseleave()
  }
  function position(){
    const r=(editor.closest('[data-codex-composer-root]')||editor).getBoundingClientRect()
    const top=r.top>100?r.top:editor.getBoundingClientRect().top
    const height=Math.max(100,top-22)
    Object.assign(box.style,{display:'block',left:r.left+'px',width:r.width+'px',bottom:Math.max(0,window.innerHeight-top+10)+'px',maxHeight:height+'px'})
    pane.style.maxHeight=height+'px'
  }
  function page(v,title,back){
    view=v;pane.replaceChildren();pane.scrollTop=0
    star.setAttribute('aria-expanded','true');star.onmouseleave();position()
    const h=node('header',pane)
    if(back)btn(h,'返回',back,'back','',true);else icon(h,'star')
    node('strong',h,'grow',title)
    if(back)btn(h,'关闭',close,'close','',true)
    return h
  }
  function entry(label,fn,pic){
    const b=btn(pane,label,fn,pic,'entry');icon(b,'right');return b
  }
  function settings(){
    page('settings','追问建议设置',()=>open(false))
    const m=btn(pane,'预测模型',modelPage,'','entry')
    const selected=models.find(x=>x.id===prefs.modelOverride)
    const value=node('span',m,'value',selected?.label||prefs.modelOverride||'跟随当前会话')
    value.title=prefs.modelOverride;icon(m,'right')
    function select(label,k,choices){
      const row=node('label',pane,'row',label),s=node('select',row)
      for(const [id,name] of Object.entries(choices))node('option',s,'',name).value=id
      s.value=prefs[k];s.onchange=()=>save({[k]:s.value})
    }
    select('思考等级','effort',levels)
    select('建议数量','count',{'1':'1 条','2':'2 条','3':'3 条','4':'4 条','5':'5 条'})
    const row=node('div',pane,'row')
    const desc=node('div',row,'','自动生成建议')
    node('small',desc,'','回复完成后调用模型，可能产生费用')
    const sw=btn(row,'自动生成建议',()=>save({enabled:!prefs.enabled},settings),'','switch',true)
    sw.setAttribute('role','switch');sw.setAttribute('aria-checked',String(prefs.enabled))
    node('hr',pane)
    entry('快捷键设置',keys,'keys')
    entry('自定义预测偏好',guidance,'sliders')
    entry('缓存管理',caches,'db')
  }
  async function modelPage(){
    page('model','预测模型',settings)
    const q=node('input',pane);q.placeholder='搜索模型或输入完整模型 ID';q.setAttribute('aria-label',q.placeholder)
    const results=node('div',pane)
    function draw(){
      results.replaceChildren()
      const query=q.value.trim()
      const choose=id=>save({modelOverride:id},settings)
      btn(results,(prefs.modelOverride?'':'✓ ')+'跟随当前会话',()=>choose(''),'','model')
      if(/^[\w][\w./:@+-]{0,180}$/.test(query))btn(results,'使用 '+query,()=>choose(query),'','model')
      for(const x of models.filter(x=>(x.label+' '+x.id).toLowerCase().includes(query.toLowerCase()))){
        const b=btn(results,(x.id===prefs.modelOverride?'✓ ':'')+x.label,()=>choose(x.id),'','model')
        node('small',b,'',x.id)
      }
    }
    q.oninput=draw;draw()
    try{models=await api.backend.invoke('models',{});draw()}catch{if(view==='model')notice('模型列表不可用，可手动输入完整 ID')}
  }
  function guidance(){
    page('guidance','自定义预测偏好',settings)
    const t=node('textarea',pane);t.rows=5;t.maxLength=800;t.value=prefs.guidance;t.placeholder='例如：优先给出简短、具体的中文操作建议。'
    t.setAttribute('aria-label','预测偏好')
    node('small',pane,'note','最多 800 字，随预测请求交给模型，请勿填写密钥。')
    btn(pane,'保存偏好',()=>save({guidance:t.value.trim()},settings))
  }
  function caches(){
    page('cache','缓存管理',settings)
    node('div',pane,'note','本窗口已缓存 '+cache.size+' 轮建议，最多 32 轮。清除不会删除聊天记录。')
    const route=JSON.stringify([location.pathname,location.hash])
    function clear(all){
      for(const [k,v] of cache)if(all||v.route===route)cache.delete(k)
      state=null;caches()
    }
    btn(pane,'清除当前会话',()=>clear(false),'','entry')
    btn(pane,'清除全部建议',()=>clear(true),'','entry')
  }
  function keys(){
    page('keys','快捷键设置',settings)
    const info=node('div',pane,'note','点击按键录制，退格键禁用。列表内用 ↑ ↓ 选择。')
    info.setAttribute('role','status')
    for(const [action,name] of Object.entries(names)){
      const k='key_'+action,row=node('div',pane,'row',name)
      const b=btn(row,prefs[k]||'off',()=>{
        if(saving)return
        b.focus();b.textContent='请按键…';b.dataset.record='yes'
      },'','key')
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
        if(value!=='off'&&(!code||/^arrow(up|down)$/.test(code))){info.textContent='请换一个组合键，↑ ↓ 保留给列表选择';return}
        const conflict=code&&Object.keys(names).find(a=>a!==action&&chord(prefs['key_'+a].trim().toLowerCase().split(/\s*\+\s*/))===code)
        if(conflict){info.textContent='已用于「'+names[conflict]+'」，请换一组';return}
        delete b.dataset.record
        await save({[k]:value,...(action==='accept'?{tabAccept:value!=='off'}:{})},()=>info.textContent='已保存 · '+name+'  '+value)
        b.textContent=prefs[k]||'off'
      }
    }
  }

  function blocked(el){
    const root=el?.closest('[data-codex-composer-root]')
    return !!root&&Array.from(root.querySelectorAll('[data-codex-composer-request],[data-codex-composer-request-navigation]')).some(shown)
  }
  function draft(el){
    const copy=el.cloneNode(true)
    copy.querySelectorAll('[data-instant-prediction],.ProseMirror-widget:not([data-mention]),.ProseMirror-trailingBreak').forEach(x=>x.remove())
    return copy.textContent.replace(/[\u200b\ufeff]/g,'')||copy.querySelector('img,[contenteditable="false"]')?.outerHTML||''
  }
  function fill(i,confirmed=false){
    if(!state?.items[i]||editor!==composer()||context()?.key!==state.key||blocked(editor)||composing){close();return}
    const old=draft(editor)
    if(old&&(!confirmed||old!==confirmDraft)){
      confirmDraft=old
      page('confirm','保留或替换草稿',render)
      node('div',pane,'note','输入框已有内容。替换后仍需手动发送。')
      btn(pane,'保留草稿',render)
      btn(pane,'替换为这条建议',()=>fill(i,true))
      return
    }
    const text=state.items[i]
    editor.focus({preventScroll:true})
    if(document.activeElement!==editor){notice('请先聚焦输入框');return}
    if(old){
      const range=document.createRange();range.selectNodeContents(editor)
      const selection=document.getSelection();selection.removeAllRanges();selection.addRange(range)
    }
    if(document.execCommand('insertText',false,text))close()
    else notice('编辑器未接受填入，已保留建议')
  }
  function render(){
    const h=page('list','追问建议')
    const s=state
    btn(h,'上一批',undo,'undo').disabled=!s?.history.length||s.busy
    btn(h,'换一批',()=>open(true),'refresh').disabled=!!s?.busy||!s
    node('span',h,'separator')
    btn(h,'追问建议设置',settings,'gear','',true)
    if(!s||s.msg)node('div',pane,'note',s?.msg||'等待本轮回复完成，或滚动到最新回复后再打开。').setAttribute('role','status')
    s?.items.forEach((item,i)=>{
      const b=btn(pane,item,()=>fill(i),'arrow','option'+(idx===i?' active':''))
      icon(b,'enter');b.title=item+' · '+(s.model||'')+' · '+levels[prefs.effort]
      b.onmouseenter=()=>highlight(i)
    })
  }
  function highlight(i){
    idx=i
    pane.querySelectorAll('.option').forEach((b,n)=>b.classList.toggle('active',n===idx))
  }
  function undo(){
    if(state?.history.length&&!state.busy){state.items=state.history.shift();idx=0;state.msg='';render()}
  }
  function toggle(){
    if(view){close();return}
    const el=composer()
    if(el&&!blocked(el)&&!draft(el)&&document.activeElement!==el)el.focus({preventScroll:true})
    open(false)
  }
  async function open(force){
    editor=composer()
    if(!editor)return
    const c=!blocked(editor)&&context()
    idx=0
    if(!c){state=null;render();return}
    observed=c.key;since=0
    const s=state=cache.get(c.key)||{key:c.key,items:[],history:[],route:JSON.stringify([location.pathname,location.hash])}
    cache.delete(c.key);cache.set(c.key,s)
    if(cache.size>32)cache.delete(cache.keys().next().value)
    if(s.busy||(!force&&s.items.length)){render();return}
    s.busy=true;s.msg='正在生成 '+prefs.count+' 条建议…';render()
    try{
      const {user,answer,override,selected,threadId}=c
      const result=await api.backend.invoke('generate',{user,answer,override,selected,threadId,previous:s.items,effort:prefs.effort,count:Number(prefs.count),guidance:prefs.guidance})
      if(result.items?.length){
        if(s.items.length)s.history=[s.items,...s.history].slice(0,3)
        s.items=result.items;s.model=result.model;s.msg=''
      }else s.msg=result.error||'生成失败，请换一批'
    }catch{s.msg='后端未响应，请换一批'}
    finally{
      s.busy=false
      if(view==='list'&&s===state){
        if(context()?.key!==s.key)close()
        else render()
      }
    }
  }
  function key(e){
    if(e.isComposing||composing||e.defaultPrevented||e.getModifierState?.('AltGraph'))return
    if(e.composedPath().includes(box)||shadow.contains(e.target)){
      if(e.key==='Escape'&&!e.composedPath()[0].dataset?.record){e.preventDefault();e.stopImmediatePropagation();close()}
      return
    }
    const el=composer()
    if(!el||e.target!==el)return
    const parts=['ctrl','alt','shift','meta'].filter(m=>e[m+'Key'])
    const action=shortcuts.get(chord([...parts,(e.code||e.key||'').toLowerCase()]))
    let fn
    if(action==='generate')fn=toggle
    if(action==='refresh')fn=()=>open(true)
    if(action==='auto')fn=()=>save({enabled:!prefs.enabled},()=>{if(view==='settings')settings()})
    if(view&&action==='dismiss')fn=close
    if(view==='list'&&state?.items.length){
      if(action==='undo')fn=undo
      if(action==='accept')fn=()=>fill(idx)
      if(!parts.length&&['ArrowUp','ArrowDown'].includes(e.code))fn=()=>{
        const n=state.items.length
        highlight((idx+(e.code==='ArrowUp'?-1:1)+n)%n)
        pane.querySelector('.active')?.scrollIntoView?.({block:'nearest'})
      }
    }
    if(fn){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)fn()}
  }
  const opts={capture:true,signal:api.signal}
  window.addEventListener('keydown',key,opts)
  window.addEventListener('pointerdown',e=>{if(view&&!e.composedPath().includes(box)&&!dock.contains(e.target))close()},opts)
  window.addEventListener('compositionstart',e=>{if(e.target===editor){composing=true;close()}},opts)
  window.addEventListener('compositionend',()=>{composing=false},opts)
  window.addEventListener('beforeinput',e=>{if(e.target===editor)close()},opts)
  update({})
  if(api.storage){
    api.track(api.storage.onChange(update))
    api.storage.get().then(update).catch(()=>notice('设置读取失败，默认手动生成'))
  }
  const timer=setInterval(()=>{
    mount()
    if(view){
      if(editor!==composer()||view==='list'&&state&&context()?.key!==state.key)close()
      else position()
      return
    }
    if(!prefs.enabled||composing||document.hidden||!document.hasFocus())return
    const el=composer()
    if(!el||document.activeElement!==el||blocked(el)||draft(el))return
    const c=context()
    if(!c?.id)return
    if(c.key!==observed){observed=c.key;since=Date.now()}
    else if(since&&Date.now()-since>1300){since=0;open(false)}
  },400)
  api.track(()=>{clearInterval(timer);clearTimeout(toastTimer);toast?.remove();dock.remove();close();box.remove();cache.clear()})
}})

