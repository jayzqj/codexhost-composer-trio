// Generated from desktop.js by build-web.mjs
export function activate(api){
  const cache=new Map()
  let prefs={webEnabled:false,rounds:"5",lengthHint:"100",imitate:true,learn:false,"showManualTrigger":true,"enabled":false,"tabAccept":true,"modelOverride":"","key_generate":"Alt+G","key_refresh":"Alt+R","key_undo":"Alt+Z","key_auto":"Alt+Shift+G","key_accept":"Tab","key_dismiss":"Esc","effort":"medium","count":"3","guidance":""}
  const builtin=[
    ['general','综合助手',`站在我的角度，结合当前目标、进度、已完成的操作和未解决的问题，预测我下一条最可能输入的消息。优先主动推进，实际验证并修复发现的问题，避免不必要的解释和重复确认。
需求阶段补充需求、研究可行性、比较方案；设计阶段优化布局和交互、先看效果图；开发阶段实现功能、完善细节；排查阶段定位、修复和复测；完成阶段检查遗漏、验收、打包部署或发布。
按顺序优先考虑：最可能立即发送的一句话、值得验证或改进的具体操作、有实际使用价值的延伸需求。引用项目、界面和技术细节，可以把紧密相关的操作合并为一句话。避免重复已完成的工作、客套话和空泛追问。每条都可直接作为用户消息发送。`],
    ['dev','全能开发助手',`根据当前任务目标和进度，预测用户会直接交给 Codex 的具体指令。优先推动下一步实现，其次补足验证或遗漏，最后考虑实用的后续优化。开发任务关注功能、缺陷、边界情况、运行测试、性能、界面与部署。排查任务紧扣定位、验证和修复；已完成任务关注验收和潜在问题。使用直接口语，不要求重复已完成的操作。`],
    ['voice','日常口吻',`像日常聊天一样自然、直接地提出下一步要求。可以使用“你研究下”“能否支持”“这个有问题，你排查下”“先设计出来我看看”等常见说法，不要机械套用。简单任务一句话就好，复杂需求可用逗号连接相关操作。避免过于正式的问句，结合实际进度提出有用的请求。`],
    ['engineer','高级程序员',`以有经验的软件开发者的视角，结合具体技术栈和模块预测下一步指令。优先关注尚未满足的需求、复现与修复缺陷、边界条件、集成测试、回归验证、性能、资源占用、数据一致性、异常处理和兼容性。按需涉及打包、部署或版本管理。不要为重构而重构，保留必要的英文技术名词。`],
    ['design','产品与 UI 优化',`从产品经理、设计师和真实用户的视角出发。发现冗余按钮、重复操作、不合理交互和空间浪费。结合界面元素指出具体位置和预期效果，关注视觉层级、信息密度、留白、原生一致性、快捷键和状态记忆。优先考虑最需要的修改和提高效率的改进，重大视觉调整可先要求查看效果图。`],
    ['brief','极简预测',`只预测最自然、最可能输入的下一句话。优先延续未完任务，兼顾另一种合理操作和容易忽略的方向。使用极简口语，能短则短；避免解释、客套、总结、重复和过度发散。`]
  ].map(([id,name,text])=>({id,name,text}))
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
  section.compact{padding:5px;border-radius:13px}
  .compact header{min-height:34px;padding:1px 5px}
  .compact strong{font-size:14px}
  .compact .option{min-height:36px;padding:7px 9px;gap:8px}
  .compact .waiting{font-size:13px;font-weight:400}
  header{font-size:13px;color:var(--sub);flex-wrap:wrap}
  strong{font-size:15px;color:CanvasText;font-weight:600}
  .grow{flex:1;min-width:0;overflow-wrap:anywhere}
  .option,.entry{width:100%;min-height:43px;gap:12px;padding:9px 13px;overflow-wrap:anywhere;white-space:normal}
  .entry,.row{justify-content:space-between;padding-inline:13px}
  .option svg,.entry svg,small,select,.note{color:var(--sub)}
  svg{flex:none}
  .option:not(.active) svg:last-child{visibility:hidden}
  .option.active{
    --accent:light-dark(#185dc2,#97c4ff);
    background:light-dark(#deecff,#193961);
    color:light-dark(#102d54,#f4f8ff);
    box-shadow:inset 0 0 0 1px light-dark(#77a9f0,#5289cc),inset 4px 0 var(--accent)
  }
  .option.active svg{color:var(--accent);stroke-width:2.2}
  @media(forced-colors:active){.option.active{outline:2px solid Highlight;outline-offset:-2px}}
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
  .preview{position:fixed;z-index:2;white-space:pre-wrap;overflow-wrap:anywhere;overflow:auto;overscroll-behavior:contain;box-sizing:border-box;background:Canvas;color:CanvasText;border:1px solid #8884;box-shadow:0 6px 22px #0002;border-radius:13px;font:14px/1.65 system-ui,sans-serif;padding:14px 16px}
  .preview strong{display:block;margin-bottom:6px}
  .danger:hover,.danger:focus-visible{background:#d332321a;color:light-dark(#a51e24,#ff9999)}
  .deleteShade{position:absolute;inset:0;display:grid;place-items:center;background:#10182830;border-radius:18px;padding:8px;overflow:hidden}
  .deleteCard{background:Canvas;color:CanvasText;max-height:100%;overflow:auto;overscroll-behavior:contain;width:min(320px,100%);min-width:0;padding:16px;border:1px solid #8884;border-radius:14px;box-shadow:0 6px 28px #0002;font:14px/1.5 system-ui,"Microsoft YaHei",sans-serif;overflow-wrap:anywhere}
  .deleteCard .note{font-size:13px;padding:6px 0 0;color:color-mix(in srgb,CanvasText 76%,Canvas)}
  .deleteCard footer{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}
  .deleteCard button{padding:5px 14px;background:#8882}
  .deleteCard .confirm{color:white;background:#bc3037}
  .deleteCard .confirm:hover{background:#a3232b}
  .deleteCard button:focus-visible{outline:2px solid #548acf;outline-offset:2px}
  .draftBar{position:sticky;bottom:-5px;background:Canvas;display:flex;align-items:center;flex-wrap:wrap;gap:5px;padding:8px 5px 6px;border-top:1px solid var(--soft);margin-top:5px}
  .draftBar small{flex:1 0 150px;font-size:12px}
  .draftBar button{padding:5px 10px;font-size:13px}
  .draftBar div{display:flex;gap:4px;margin-left:auto}
  section:has(.draftBar){scroll-padding-bottom:84px}
  .pair:hover{background:var(--hover)}
  .pair>button{min-height:34px;min-width:34px;justify-content:center}
  .pair>button.grow{justify-content:start}
  .pair>button.grow>.grow{flex:none;max-width:70%;overflow-wrap:anywhere}
  .pair{display:flex;align-items:center;border-radius:10px;padding:3px 8px}
  .selected{background:var(--hover)}
  .tick{width:16px;color:#3675d6}.badge{background:var(--soft);padding:2px 6px;border-radius:6px}
  .link{color:light-dark(#135abe,#9bc4ff)}
  .primary,.primary:hover{background:#125fce;color:white;padding:8px 15px}
  .field{display:block;padding:10px 12px}.field input,.field textarea{margin:6px 0;width:100%;resize:vertical}
  .len{width:86px;margin:0 3px}
  .model{display:block;width:100%;padding:8px 12px;overflow-wrap:anywhere}
  small{font-size:12px;display:block}
  @media(max-width:480px){header button{padding:4px;gap:2px}header{gap:2px}.option{gap:6px}}
  `)
  const pane=node('section',shadow)
  const paths={trash:'M3 6H21M9 6V3H15V6M5 6L6 21H18L19 6M10 10V17M14 10V17',pencil:'M4 16L16 4Q18 2 20 4Q22 6 20 8L8 20L3 21Z M14 6L18 10',star:'M9 3Q10 10 17 11Q10 12 9 19Q8 12 1 11Q8 10 9 3Z M18 2V8M15 5H21',undo:'M9 5L3 11L9 17M3 11H15A5 5 0 0 1 15 21H12',refresh:'M20 9A8 8 0 1 0 20 15M20 3V9H14',gear:'M10 2H14L15 5L18 6L21 6L23 10L20 12L21 15L21 18L17 21L14 20L12 22L8 21L7 18L3 17L2 13L4 10L3 7L7 4L9 5Z M16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12',arrow:'M5 19L19 5M6 5H19V18',enter:'M20 5V14H4M9 9L4 14L9 19',back:'M15 5L8 12L15 19',right:'M9 5L16 12L9 19',close:'M5 5L19 19M5 19L19 5',keys:'M2 5H22V19H2Z M6 9h1m3 0h1m3 0h1m3 0h.2M6 12h1m3 0h1m3 0h1m3 0h.2M8 15H16',sliders:'M3 7H8M14 7H21M3 17H12M18 17H21M14 7a3 3 0 1 1-6 0a3 3 0 1 1 6 0M18 17a3 3 0 1 1-6 0a3 3 0 1 1 6 0',db:'M4 6a8 3 0 1 0 16 0a8 3 0 1 0-16 0V18a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0'}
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
  const web=!!api.session?.getActive
  const autoKey=web?'webEnabled':'enabled'
  const messages=new Set()
  let webMount,webSession=''
  function session(){return web?api.session.getActive():null}
  function routeKey(){return web?session()?.id:JSON.stringify([location.pathname,location.hash])}
  function webEditor(){
    const root=document.querySelector('[data-cx-region="conversation"]')
    if(!root||!session())return
    const seats=[...root.querySelectorAll('[data-composer-seat]')].filter(x=>!x.closest('[data-conversation-session]')?.parentElement?.closest('[data-conversation-session]'))
    const scope=seats[0]||root.querySelector('[data-cx-region="composer-dock"],[data-composer-dock]')||root
    const inputs=[...scope.querySelectorAll('textarea:not([disabled]):not([readonly]),[contenteditable="true"]:not([aria-disabled="true"])')].filter(shown)
    if(inputs.length===1)return inputs[0]
  }
  function mountWeb(){
    const id=session()?.id
    if(id!==webSession){close();webSession=id;observed=''}
    if(!prefs.showManualTrigger||!id||!webEditor()){
      webMount?.dispose();webMount=null;dock.remove();return
    }
    // Host's composer-dock is the status strip below the card.
    // Prefer the desktop screenshot button, then the mode row.
    const editor=webEditor()
    const card=editor.closest('[class*="_card_"],[data-composer-seat]')
    const capture=card&&[...card.querySelectorAll('button[aria-label],button[title]')].find(b=>
      /^(桌面截图|桌面截圖|Desktop screenshot|Capture desktop|Take (?:a )?screenshot|Screenshot)$/i.test((b.getAttribute('aria-label')||b.title||'').trim())&&shown(b))
    if(capture){
      if(webMount){webMount.dispose();webMount=null}
      if(capture.previousElementSibling!==dock)capture.before(dock)
      return
    }
    const row=card&&[...card.querySelectorAll('[class*="_modes_"],[data-composer-modes]')].find(x=>shown(x)&&x.querySelector('button'))
    if(row){
      if(webMount){webMount.dispose();webMount=null}
      if(row.firstElementChild!==dock)row.prepend(dock)
      return
    }
    if(webMount?.container.isConnected&&dock.isConnected)return
    webMount?.dispose()
    webMount=api.dom.mount('composer-dock','append')
    if(!webMount){dock.remove();return}
    webMount.container.style.cssText='display:inline-flex;align-items:center;flex:none;z-index:1'
    webMount.container.append(dock)
  }
  function webContext(full){
    const s=session()
    if(!s?.id||s.running||s.isBlank)return
    const current=[...messages].filter(m=>m.sessionId===s.id&&!m.isStreaming&&m.element.isConnected&&!m.signal?.aborted)
    current.sort((a,b)=>a.element===b.element?0:a.element.compareDocumentPosition(b.element)&4?-1:1)
    const turns=[]
    for(const m of current){
      const text=(m.element.innerText||m.element.textContent||'').trim()
      if(!text)continue
      if(m.role==='user')turns.push({user:text.slice(-1800),answer:''})
      else if(m.role==='assistant'){
        if(!turns.length)turns.push({user:''})
        Object.assign(turns.at(-1),{answer:text.slice(-3500),id:m.messageId||m.nodeKey||m.turn})
      }
    }
    const last=turns.pop()
    if(!last?.answer)return
    const {id,user,answer}=last
    const override=prefs.modelOverride.trim()
    const selected=typeof s.model==='string'?s.model:''
    const threadId=s.isRemote?'':s.id
    const key=JSON.stringify([s.id,id,user,answer,prefs.count,prefs.effort,prefs.rounds,prefs.lengthHint,prefs.imitate,prefs.learn,activeTemplate().text,override,selected])
    const complete=full?turns.filter(t=>t.answer&&t.user):[]
    const history=complete.slice(Math.max(0,complete.length-Number(prefs.rounds)+1))
    return {key,id,user,answer,override,selected,threadId,history}
  }
  function watchWeb(){
    if(!web)return
    const off=api.conversation?.observeMessages?.(m=>{
      if(m.isStreaming||m.signal?.aborted)return
      messages.add(m)
      m.signal?.addEventListener('abort',()=>messages.delete(m),{once:true})
    })
    api.track(()=>{if(typeof off==='function')off();messages.clear();webMount?.dispose()})
  }
  function composer(){
    if(web)return webEditor()
    const es=[...document.querySelectorAll('[data-codex-composer][contenteditable="true"],[data-codex-composer-root] .ProseMirror[contenteditable="true"]')].filter(shown)
    if(es.length!==1)return
    if(!es[0].closest('[data-dot-composer="true"]'))return es[0]
  }
  function mount(){
    if(web)return mountWeb()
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

  function recent(turn){
    if(!turn||Number(prefs.rounds)<=1)return []
    const scope=turn.closest('main,[role="main"]')||document
    const selector=turn.hasAttribute('data-turn-key')?'[data-turn-key]':'[data-octane-turn]'
    const all=[...scope.querySelectorAll(selector)].filter(shown)
    const history=[]
    for(let i=all.indexOf(turn)-1;i>=0&&history.length<Number(prefs.rounds)-1;i--){
      const t=all[i]
      if(t.contains(turn))continue
      const user=t.querySelector('[data-user-message-bubble]')?.innerText?.trim()
      const answer=[...t.querySelectorAll('[data-local-conversation-final-assistant]:not([data-local-conversation-final-assistant="false"]),[data-final-response]:not([data-final-response="false"])')].filter(shown).at(-1)?.innerText?.trim()
      if(user&&answer)history.unshift({user:user.slice(-1800),answer:answer.slice(-3500)})
    }
    return history
  }
  function context(full=false){
    if(web)return webContext(full)
    const turns=[...document.querySelectorAll('[data-turn-key],[data-octane-turn]')].filter(shown)
    const last=turns.at(-1)
    const turn=last?.closest('[data-turn-key]')||last
    const scope=turn||document
    const final=[...scope.querySelectorAll('[data-local-conversation-final-assistant]:not([data-local-conversation-final-assistant="false"]),[data-final-response]:not([data-final-response="false"])')].filter(shown).at(-1)
    if(!final||scope.querySelector('[data-turn-finishing="true"]'))return
    const bubble=[...scope.querySelectorAll('[data-user-message-bubble]')].filter(shown).at(-1)
    if(bubble && !(bubble.compareDocumentPosition(final)&4))return
    const user=(bubble?.innerText||'').trim().slice(-1800)
    const answer=(final.innerText||'').trim().slice(-3500)
    if(!answer)return
    const id=turn?.getAttribute('data-turn-key')||turn?.getAttribute('data-octane-turn')||final.getAttribute('data-transcript-key')
    const root=composer()?.closest('[data-codex-composer-root]')
    const picker=root?.querySelector('[data-composer-model-picker]')||root
    const labels=[...picker?.querySelectorAll('[data-model-selection-label]')||[]]
    const selected=(labels.find(shown)||labels[0])?.getAttribute('data-model-selection-label')?.trim()||''
    const override=prefs.modelOverride.trim()
    const threadId=(location.pathname+location.hash).match(/\/local\/([0-9a-f-]{36})(?:[/?#]|$)/i)?.[1]||''
    return {key:JSON.stringify([location.pathname,location.hash,id,user,answer,prefs.count,prefs.effort,prefs.rounds,prefs.lengthHint,prefs.imitate,prefs.learn,activeTemplate().text,override,override?'':selected]),user,answer,id,selected,override,threadId,history:full?recent(turn):[]}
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
    if(!/^(?:[1-9]|1\d|20)$/.test(prefs.rounds))prefs.rounds='5'
    if(!/^(?:[1-9]\d*)?$/.test(prefs.lengthHint))prefs.lengthHint='100'
    bindKeys()
    hideHint()
    star.setAttribute('aria-expanded',String(!!view))
    mount()
  }
  async function save(delta,after){
    if(saving){await saving;return save(delta,after)}
    let done
    saving=new Promise(r=>done=r)
    try{
      const next={...prefs,...delta}
      await api.storage.set(next)
      if(api.signal.aborted)return
      update(next);if(view)after?.()
    }catch{notice('保存失败，请重试');if(view==='settings')settings()}
    finally{saving=false;done()}
  }
  function close(){
    dismissDeletion()
    dismissPreview()
    view='';confirmDraft=null;box.style.display='none';star.setAttribute('aria-expanded','false');star.onmouseleave()
  }
  function position(){
    const card=editor.closest('[class*="_card_"],[data-codex-composer-root]')||editor
    const r=card.getBoundingClientRect()
    const waiting=view==='list'&&!state
    pane.classList.toggle('compact',view==='list')
    const limit=waiting?338:view==='list'?460:490
    const width=Math.max(0,Math.min(limit,window.innerWidth-24,Math.max(310,r.width)))
    const left=Math.max(12,Math.min(r.left,window.innerWidth-width-12))
    const top=r.top>100?r.top:editor.getBoundingClientRect().top
    const height=Math.max(100,top-22)
    Object.assign(box.style,{display:'block',left:left+'px',width:width+'px',bottom:Math.max(0,window.innerHeight-top+10)+'px',maxHeight:height+'px'})
    pane.style.maxHeight=height+'px'
  }
  function page(v,title,back){
    confirmDraft=null
    dismissDeletion()
    dismissPreview()
    hideHint()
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
    page('settings','追问建议设置',async()=>{if(saving)await saving;if(view==='settings')open(false)})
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
    const sw=btn(row,'自动生成建议',()=>save({[autoKey]:!prefs[autoKey]},settings),'','switch',true)
    sw.setAttribute('role','switch');sw.setAttribute('aria-checked',String(prefs[autoKey]))
    node('hr',pane)
    const length=node('label',pane,'row')
    node('span',length,'grow','每条建议字数')
    const field=node('input',length,'len');field.inputMode='numeric';field.value=prefs.lengthHint;field.placeholder='不限'
    field.onchange=()=>{
      const v=field.value.trim()
      if(!/^(?:[1-9]\d*)?$/.test(v)){field.value=prefs.lengthHint;notice('请填写正整数或留空');return}
      save({lengthHint:v})
    }
    field.onkeydown=e=>{if(e.key==='Enter')field.blur()}
    node('span',length,'','字以内')
    node('small',pane,'note','仅作参考，超出也会完整显示。留空不限。')
    select('上下文轮数','rounds',Object.fromEntries(Array.from({length:20},(_,i)=>[i+1,'最近 '+(i+1)+' 轮'])))
    if(state?.used)node('small',pane,'note','上次生成实际参考 '+state.used+' 轮，含当前轮。仅使用已加载对话。')
    node('hr',pane)
    const pref=entry('预测偏好',preferences,'sliders')
    pref.insertBefore(node('small',pref,'value',activeTemplate().name),pref.lastChild)
    entry('快捷键设置',keys,'keys')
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
  let library={templates:[],selected:'general',stats:{}}
  function templates(){
    return [...builtin,...(prefs.guidance?[{id:'legacy',name:'旧版自定义偏好',text:prefs.guidance}]:[]),...library.templates].filter(t=>!library.removed?.includes(t.id))
  }
  function activeTemplate(){return templates().find(t=>t.id===library.selected)||templates()[0]||{id:'',name:'无模板',text:''}}
  async function modify(p,after){
    try{
      library=await api.backend.invoke('modify',p)
      if(view&&!api.signal.aborted)after?.()
    }catch{if(!api.signal.aborted)notice('偏好未保存，请检查插件后端')}
  }
  function learn(...tags){if(prefs.learn)modify({op:'learn',tags})}
  function record(text){
    const interest=[['验证',/测试|检查|验证|验收|核对/],['修复',/修复|报错|排查|问题/],['发布',/部署|提交|发布|打包/],['设计',/界面|设计|布局|UI/i],['实现',/开发|实现|添加|改|功能/]]
    learn(interest.find(x=>x[1].test(text))?.[0]||'其他',text.length<35?'简短':'详细')
  }
  function preferenceSwitch(name,k){
    const r=node('div',pane,'row',name)
    const b=btn(r,name,()=>save({[k]:!prefs[k]},preferences),'','switch',true)
    b.setAttribute('role','switch');b.setAttribute('aria-checked',String(prefs[k]))
  }
  let hovering,showTimer,leaveTimer
  const tip=node('aside',shadow,'preview')
  tip.hidden=true;tip.id='trio-preview';tip.setAttribute('role','tooltip')
  function dismissPreview(){
    clearTimeout(showTimer);clearTimeout(leaveTimer);hovering?.removeAttribute('aria-describedby');hovering=null;tip.hidden=true
  }
  function releasePreview(){clearTimeout(leaveTimer);leaveTimer=setTimeout(dismissPreview,180)}
  tip.onmouseenter=()=>clearTimeout(leaveTimer);tip.onmouseleave=releasePreview
  function preview(b,t){
    dismissPreview()
    hovering=b
    showTimer=setTimeout(()=>{
      if(!b.isConnected||view!=='preferences')return
      tip.replaceChildren()
      node('strong',tip,'',t.name)
      node('div',tip,'',t.text)
      b.setAttribute('aria-describedby',tip.id)
      const r=b.getBoundingClientRect(),w=Math.min(420,window.innerWidth-24)
      const above=r.top>window.innerHeight-r.bottom
      const room=Math.max(60,(above?r.top:window.innerHeight-r.bottom)-20)
      Object.assign(tip.style,{width:w+'px',left:Math.max(12,Math.min(r.left,window.innerWidth-w-12))+'px',maxHeight:Math.min(300,room)+'px',top:above?'auto':r.bottom+6+'px',bottom:above?window.innerHeight-r.top+6+'px':'auto'})
      tip.hidden=false;tip.scrollTop=0
    },300)
  }
  let deletion
  function dismissDeletion(restore=false){
    if(!deletion)return
    const {layer,trigger}=deletion
    deletion=null
    layer.remove()
    pane.removeAttribute('inert')
    if(restore)trigger?.focus({preventScroll:true})
  }
  function removeTemplate(t,trigger){
    if(deletion)return
    dismissPreview()
    const custom=t.id.startsWith('user-')
    const next=templates().find(v=>v.id!==t.id)
    const scroll=view==='preferences'?pane.scrollTop:0
    const layer=node('div',shadow,'deleteShade')
    const dialog=node('div',layer,'deleteCard')
    dialog.setAttribute('role','alertdialog')
    dialog.setAttribute('aria-modal','true')
    dialog.setAttribute('aria-labelledby','deleteTitle')
    dialog.setAttribute('aria-describedby','deleteInfo')
    node('strong',dialog,'','删除模板？').id='deleteTitle'
    const info=node('div',dialog,'note','「'+t.name+'」'+(custom?'删除后无法恢复。':'将从列表移除，可随时恢复。'))
    info.id='deleteInfo'
    if(t.id===activeTemplate().id)node('div',info,'',next?'将使用「'+next.name+'」。':'将不使用额外的模板指令。')
    const actions=node('footer',dialog)
    const cancel=btn(actions,'取消',()=>dismissDeletion(true))
    const confirm=btn(actions,'确认删除',async()=>{
      if(deletion?.layer!==layer||deletion.busy)return
      deletion.busy=true
      cancel.disabled=confirm.disabled=true
      await modify({op:custom?'delete':'removeBuiltin',id:t.id,fallback:next?.id||''},()=>{
        if(deletion?.layer!==layer)return
        preferences()
        pane.scrollTop=scroll
      })
      if(deletion?.layer===layer){
        deletion.busy=false
        cancel.disabled=confirm.disabled=false
        cancel.focus({preventScroll:true})
      }
    },'','confirm')
    deletion={layer,trigger,busy:false,cancel,confirm}
    pane.setAttribute('inert','')
    layer.onclick=e=>{if(e.target===layer&&!deletion?.busy)dismissDeletion(true)}
    cancel.focus({preventScroll:true})
  }
  function preferences(){
    page('preferences','预测偏好',settings)
    preferenceSwitch('模仿我的表达习惯','imitate')
    preferenceSwitch('本地偏好学习','learn')
    node('small',pane,'note','开启后仅保存操作和分类计数，生成时附带偏好摘要。')
    node('hr',pane)
    const bar=node('div',pane,'row','偏好模板')
    btn(bar,'新建模板',()=>editTemplate(),'','link')
    for(const t of templates()){
      const chosen=activeTemplate().id===t.id
      const row=node('div',pane,'pair'+(chosen?' selected':''))
      const pick=btn(row,t.name,()=>modify({op:'choose',id:t.id},preferences),'','grow')
      pick.setAttribute('aria-pressed',String(chosen))
      pick.removeAttribute('title')
      pick.onmouseenter=pick.onfocus=()=>preview(pick,t)
      pick.onmouseleave=pick.onblur=releasePreview
      const mark=node('span',pick,'tick',chosen?'✓':'');pick.prepend(mark)
      if(t.id==='general')node('small',pick,'badge','默认')
      btn(row,'编辑 '+t.name,()=>editTemplate(t),'pencil','',true)
      btn(row,'删除 '+t.name,e=>removeTemplate(t,e.currentTarget),'trash','danger',true)
    }
    if(library.removed?.length)btn(pane,'恢复内置模板',()=>modify({op:'restore'},preferences),'','link')
    node('small',pane,'note','悬停或聚焦模板名预览全文，点铅笔查看或编辑。')
  }
  function editTemplate(t){
    const custom=t?.id.startsWith('user-'),copy=t&&!custom
    page('edit',custom?'编辑模板':copy?'编辑内置模板':'新建模板',preferences)
    const title=node('label',pane,'field','模板名称')
    const name=node('input',title);name.value=(t?.name||'')+(copy?' · 我的版本':'')
    const content=node('label',pane,'field','预测偏好')
    const body=node('textarea',content);body.rows=7;body.value=t?.text||''
    body.placeholder='描述你希望优先预测的下一步任务…'
    let use=!custom||activeTemplate().id===t.id
    if(copy)node('div',pane,'note','保存为新模板，保留内置原版。')
    else{
      const line=node('div',pane,'row','保存后使用')
      const toggle=btn(line,'保存后使用',()=>{use=!use;toggle.setAttribute('aria-checked',String(use))},'','switch',true)
      toggle.setAttribute('role','switch');toggle.setAttribute('aria-checked',String(use))
    }
    const actions=node('div',pane,'row')
    if(t)btn(actions,'删除模板',e=>removeTemplate(t,e.currentTarget),'','danger')
    node('span',actions,'grow')
    btn(actions,'取消',preferences)
    const submit=btn(actions,copy?'另存并使用':'保存模板',async()=>{
      const label=name.value.trim(),text=body.value.trim()
      if(!label||!text){notice('请填写模板名称和预测偏好');return}
      if([...builtin,...library.templates].some(v=>v.name===label&&(!custom||v.id!==t.id))){notice('模板名称已使用');return}
      submit.disabled=true
      await modify({op:'save',id:custom?t.id:'user-'+Date.now().toString(36),use,name:label,text},preferences)
      submit.disabled=false
    },'','primary')
  }
  function caches(){
    page('cache','缓存管理',settings)
    node('div',pane,'note','本窗口已缓存 '+cache.size+' 轮建议，最多 32 轮。清除不会删除聊天记录。')
    const route=routeKey()
    function clear(all){
      for(const [k,v] of cache)if(all||v.route===route)cache.delete(k)
      state=null;caches()
    }
    btn(pane,'清除当前会话',()=>clear(false),'','entry')
    btn(pane,'清除全部建议',()=>clear(true),'','entry')
    node('hr',pane)
    node('small',pane,'note','本地已记录 '+Object.values(library.stats).reduce((a,b)=>a+b,0)+' 项偏好计数')
    btn(pane,'清除学习记录',()=>modify({op:'reset'},caches),'','entry')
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
    if(web)return !!el?.closest('[data-composer-seat]')?.querySelector('[data-approval-key],[data-plan-review-key],[data-question-key]')
    const root=el?.closest('[data-codex-composer-root]')
    return !!root&&Array.from(root.querySelectorAll('[data-codex-composer-request],[data-codex-composer-request-navigation]')).some(shown)
  }
  function draft(el){
    if(el.tagName==='TEXTAREA')return el.value
    const copy=el.cloneNode(true)
    // Native predictions can leave a ProseMirror caret spacer beside the widget.
    // Ignore only the editor's sourceless separator, never an attached image.
    copy.querySelectorAll([
      '[data-instant-prediction]', 'span[data-cumberbatch]',
      '.ProseMirror-widget:not([data-mention])', '.ProseMirror-trailingBreak',
      'img.ProseMirror-separator:not([src]):not([srcset])'
    ].join(',')).forEach(x=>x.remove())
    return copy.textContent.replace(/[\u200b\ufeff]/g,'')||copy.querySelector('img,[contenteditable="false"]')?.outerHTML||''
  }
  function keepDraft(){
    confirmDraft=null
    pane.querySelector('.draftBar')?.remove()
    if(shadow.activeElement==null&&document.activeElement!==editor)editor.focus({preventScroll:true})
  }
  function askDraft(i,old){
    highlight(i)
    let bar=pane.querySelector('.draftBar')
    if(!bar){
      bar=node('footer',pane,'draftBar')
      node('small',bar).setAttribute('role','status')
      const actions=node('div',bar)
      btn(actions,'保留草稿',keepDraft)
      btn(actions,'替换为这条建议',()=>{
        if(confirmDraft?.bar===bar)fill(confirmDraft.i,true)
      },'','primary')
    }
    confirmDraft={bar,i,old,text:state.items[i]}
    bar.firstChild.textContent='已选第 '+(i+1)+' 条 · 替换后不会发送'
    pane.querySelector('.active')?.scrollIntoView?.({block:'nearest'})
  }
  function fill(i,confirmed=false){
    if(!state?.items[i]||editor!==composer()||context()?.key!==state.key||blocked(editor)||composing){close();return}
    const old=draft(editor)
    if(confirmed&&(confirmDraft?.old!==old||confirmDraft?.text!==state.items[i])){
      keepDraft()
      notice('草稿或建议已变化，请重新选择')
      return
    }
    if(old&&!confirmed){askDraft(i,old);return}
    const text=state.items[i]
    editor.focus({preventScroll:true})
    if(document.activeElement!==editor){notice('请先聚焦输入框');return}
    if(editor.tagName==='TEXTAREA'){
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(editor,text)
      editor.dispatchEvent(new Event('input',{bubbles:true}))
      record(text);close();return
    }
    if(old){
      const range=document.createRange();range.selectNodeContents(editor)
      const selection=document.getSelection();selection.removeAllRanges();selection.addRange(range)
    }
    if(document.execCommand('insertText',false,text)){record(text);close()}
    else notice('编辑器未接受填入，已保留建议')
  }
  function render(){
    const h=page('list','追问建议')
    const s=state
    if(!s){
      const label=h.querySelector('strong')
      label.classList.add('waiting')
      label.setAttribute('role','status')
      label.textContent=web&&session()?.running?'等本轮回复完成后再查看建议':'请等回复完成，或滚动到最新回复'
      btn(h,'追问建议设置',settings,'gear','',true)
      return
    }
    btn(h,'上一批',undo,'undo').disabled=!s?.history.length||s.busy
    btn(h,'换一批',()=>open(true),'refresh').disabled=!!s?.busy||!s
    node('span',h,'separator')
    btn(h,'追问建议设置',settings,'gear','',true)
    if(s.msg)node('div',pane,'note',s.msg).setAttribute('role','status')
    s?.items.forEach((item,i)=>{
      const b=btn(pane,item,()=>fill(i),'arrow','option'+(idx===i?' active':''))
      icon(b,'enter');b.title=item+' · '+(s.model||'')+' · '+levels[prefs.effort]
      if(idx===i)b.setAttribute('aria-current','true')
      b.onmouseenter=b.onfocus=()=>{if(!confirmDraft)highlight(i)}
    })
  }
  function highlight(i){
    idx=i
    pane.querySelectorAll('.option').forEach((b,n)=>{
      b.classList.toggle('active',n===idx)
      if(n===idx)b.setAttribute('aria-current','true')
      else b.removeAttribute('aria-current')
    })
  }
  function undo(){
    if(state?.history.length&&!state.busy){learn('回退');state.items=state.history.shift();idx=0;state.msg='';render()}
  }
  function toggle(){
    if(view){close();return}
    const el=composer()
    if(el&&!blocked(el)&&!draft(el)&&document.activeElement!==el)el.focus({preventScroll:true})
    open(false)
  }
  async function predict(params){
    const started=await api.backend.invoke('generate',params)
    if(!started.job)return started
    const end=Date.now()+35000
    while(Date.now()<end&&!api.signal.aborted){
      await new Promise(resolve=>setTimeout(resolve,350))
      if(api.signal.aborted)break
      const result=await api.backend.invoke('poll',{job:started.job})
      if(!result.pending)return result
    }
    return {error:'等待超时，请换一批'}
  }
  async function open(force){
    editor=composer()
    if(!editor)return
    const c=!blocked(editor)&&context(true)
    idx=0
    if(!c){state=null;render();return}
    observed=c.key;since=0
    const s=state=cache.get(c.key)||{key:c.key,items:[],history:[],route:routeKey()}
    cache.delete(c.key);cache.set(c.key,s)
    if(cache.size>32)cache.delete(cache.keys().next().value)
    if(s.busy||(!force&&s.items.length)){render();return}
    s.busy=true;s.msg='正在生成 '+prefs.count+' 条建议…';render()
    try{
      const {user,answer,override,selected,threadId}=c
      const result=await predict({user,answer,override,selected,threadId,previous:s.items,effort:prefs.effort,count:Number(prefs.count),guidance:activeTemplate().text,history:c.history,imitate:prefs.imitate,lengthHint:prefs.lengthHint,learn:prefs.learn})
      if(result.items?.length){
        if(s.items.length)s.history=[s.items,...s.history].slice(0,3)
        if(force&&s.items.length)learn('换批')
        s.used=c.history.length+1;s.items=result.items;s.model=result.model;s.msg=''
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
    if(confirmDraft&&!e.isComposing&&e.key==='Escape'){
      e.preventDefault();e.stopImmediatePropagation();keepDraft();return
    }
    if(deletion){
      if(e.key==='Escape'||e.key==='Tab'){
        e.preventDefault();e.stopImmediatePropagation()
        if(deletion.busy)return
        if(e.key==='Escape')dismissDeletion(true)
        else (shadow.activeElement===deletion.cancel?deletion.confirm:deletion.cancel).focus()
      }
      return
    }
    if(e.key==='Escape'&&!tip.hidden){e.preventDefault();e.stopImmediatePropagation();dismissPreview();return}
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
    if(action==='auto')fn=()=>save({[autoKey]:!prefs[autoKey]},()=>{if(view==='settings')settings()})
    if(view&&action==='dismiss')fn=confirmDraft?keepDraft:close
    if(view==='list'&&state?.items.length){
      if(action==='undo')fn=undo
      if(action==='accept'&&!confirmDraft)fn=()=>fill(idx)
      if(confirmDraft&&e.code==='Tab'&&!parts.length)fn=()=>confirmDraft.bar.querySelector('button').focus()
      if(!parts.length&&['ArrowUp','ArrowDown'].includes(e.code))fn=()=>{
        const n=state.items.length
        const next=(idx+(e.code==='ArrowUp'?-1:1)+n)%n
        if(confirmDraft)fill(next)
        else highlight(next)
        pane.querySelector('.active')?.scrollIntoView?.({block:'nearest'})
      }
    }
    if(fn){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)fn()}
  }
  const opts={capture:true,signal:api.signal}
  let hintTimer,hint
  function hideHint(){
    clearTimeout(hintTimer)
    star.removeAttribute('aria-describedby')
    hint?.remove()
    hint=null
  }
  function showHint(){
    hideHint()
    if(view)return
    hintTimer=setTimeout(()=>{
      if(view||!star.isConnected||api.signal.aborted)return
      const r=star.getBoundingClientRect()
      if(!r.width||!r.height)return
      hint=node('div',document.body)
      hint.setAttribute('role','tooltip')
      hint.id='composer-trio-star-tooltip'
      hint.style.cssText='position:fixed;z-index:10002;display:flex;align-items:center;gap:7px;box-sizing:border-box;max-width:calc(100vw - 16px);pointer-events:none;background:#202124;color:white;box-shadow:0 3px 12px #0002;font:500 13px/18px system-ui,"Microsoft YaHei",sans-serif;overflow-wrap:anywhere;'+(web?'border-radius:8px;padding:4px 8px':'border-radius:16px;padding:5px 9px')
      node('span',hint,'','追问建议 · '+(prefs[autoKey]?'自动生成已开':'手动生成'))
      const key=prefs.key_generate.trim()
      if(key&&key.toLowerCase()!=='off'){
        const badge=node('span',hint,'',key)
        badge.style.cssText='background:#ffffff38;border-radius:10px;padding:0 6px;font-size:12px'
      }
      const left=Math.min(innerWidth-hint.offsetWidth-8,r.left+(r.width-hint.offsetWidth)/2)
      hint.style.left=Math.max(8,left)+'px'
      hint.style.top=Math.max(4,r.top-hint.offsetHeight-(web?8:5))+'px'
      star.setAttribute('aria-describedby',hint.id)
    },300)
  }
  star.addEventListener('mouseenter',showHint)
  star.addEventListener('focus',showHint)
  for(const event of ['mouseleave','blur','click'])star.addEventListener(event,hideHint)
  for(const event of ['blur','resize','pointerdown','keydown'])window.addEventListener(event,hideHint,opts)
  api.track(hideHint)
  window.addEventListener('keydown',key,opts)
  window.addEventListener('pointerdown',e=>{if(view&&!e.composedPath().includes(box)&&!dock.contains(e.target))close()},opts)
  window.addEventListener('compositionstart',e=>{if(e.target===editor){composing=true;close()}},opts)
  window.addEventListener('compositionend',()=>{composing=false},opts)
  window.addEventListener('beforeinput',e=>{if(e.target===editor)close()},opts)
  async function syncLibrary(){
    try{
      const data=await api.backend.invoke('library',{})
      if(api.signal.aborted||!data?.templates)return
      const changed=JSON.stringify([library.selected,library.templates,library.removed])!==JSON.stringify([data.selected,data.templates,data.removed])
      library=data
      if(changed&&!deletion&&view==='preferences')preferences()
      if(changed&&view==='settings')settings()
    }catch{if(!api.signal.aborted)notice('未能同步模板，请检查扩展后端')}
  }
  syncLibrary()
  window.addEventListener('focus',syncLibrary,{signal:api.signal})
  watchWeb()
  update({})
  if(api.storage){
    api.track(api.storage.onChange(update))
    api.storage.get().then(update).catch(()=>notice('设置读取失败，默认手动生成'))
  }
  pane.addEventListener('scroll',dismissPreview)
  const timer=setInterval(()=>{
    mount()
    if(hint&&!star.isConnected)hideHint()
    if(view){
      if(editor!==composer()||view==='list'&&state&&context()?.key!==state.key)close()
      else position()
      return
    }
    if(!prefs[autoKey]||composing||document.hidden||!document.hasFocus())return
    const el=composer()
    if(!el||document.activeElement!==el||blocked(el)||draft(el))return
    const c=context()
    if(!c?.id)return
    if(c.key!==observed){observed=c.key;since=Date.now()}
    else if(since&&Date.now()-since>1300){since=0;open(false)}
  },400)
  api.track(()=>{clearInterval(timer);clearTimeout(toastTimer);toast?.remove();dock.remove();close();box.remove();cache.clear()})
}
