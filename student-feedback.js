/* Student feedback: render exactly the stored mathematical expressions in an
   LTR island, while the surrounding Hebrew stays RTL. No HTML from feedback
   is ever inserted. Load MathJax only when a formula is present. */
(() => {
  "use strict";
  const formulaPattern = /\[\[([\s\S]*?)\]\](?!\])|\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]|\$\$([\s\S]*?)\$\$/g;
  const symbols = {
    alpha:"α", beta:"β", gamma:"γ", delta:"δ", theta:"θ", lambda:"λ",
    mu:"μ", pi:"π", sigma:"σ", phi:"φ", omega:"ω",
    Delta:"Δ", Sigma:"Σ", Omega:"Ω", infty:"∞",
    cup:"∪", cap:"∩", setminus:"∖", subset:"⊂", subseteq:"⊆",
    in:"∈", notin:"∉", le:"≤", leq:"≤", ge:"≥", geq:"≥",
    ne:"≠", neq:"≠", approx:"≈", pm:"±", mp:"∓",
    cdot:"·", times:"×", div:"÷", circum:"∘", angle:"∠",
    Rightarrow:"⇒", Leftarrow:"⇐", Leftrightarrow:"⇔",
    to:"→", rightarrow:"→", ldots:"…", dots:"…"
  };
  const safeCommands = new Set([
    ...Object.keys(symbols), "frac","dfrac","tfrac","sqrt","sin","cos","tan",
    "cot","sec","csc","log","ln","exp","lim","min","max","sum","prod",
    "left","right","lvert","rvert","lVert","rVert","vert","Vert","overline",
    "underline","widehat","hat","vec","text","mathrm","mathbf","mathit",
    "mathbb","mathcal","operatorname","quad","qquad","big","Big","bigl",
    "bigr","Bigl","Bigr","degree","arcsin","arccos","arctan","overrightarrow",
    "perp","parallel","triangle","cong","sim","equiv","forall","exists"
  ]);
  function safeForMathJax(tex) {
    return !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(tex) &&
      [...tex.matchAll(/\\([A-Za-z]+|.)/g)].every(m =>
        safeCommands.has(m[1]) || /^[,;! :%_{}|\\]$/.test(m[1]));
  }
  function readableFallback(tex) {
    let s = tex.trim().replace(/^(\$+)|(\$+)$/g, "");
    // Transform only simple, fully matched constructs; keep any remaining
    // notation rather than changing its mathematical meaning.
    for (let k=0;k<5;k++) {
      const old=s;
      s=s.replace(/\\(?:dfrac|tfrac|frac)\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g,
        (_,a,b)=>"("+a+")/("+b+")")
        .replace(/\\sqrt\s*\{([^{}]*)\}/g, (_,a)=>"√("+a+")")
        .replace(/\\(?:mathrm|text|mathbf|mathit|operatorname)\s*\{([^{}]*)\}/g,"$1");
      if(s===old)break;
    }
    s=s.replace(/\\([A-Za-z]+)/g,(whole,cmd)=>{
      if(Object.hasOwn(symbols,cmd))return symbols[cmd];
      if(["left","right","big","Big","bigl","bigr","Bigl","Bigr"].includes(cmd))return "";
      if(["sin","cos","tan","cot","sec","csc","log","ln","lim","exp"].includes(cmd))return cmd;
      return whole;
    }).replace(/\\[,;!:]/g," ").replace(/\\([{}_%|])/g,"$1");
    return s.replace(/-/g,"−");
  }
  let loader;
  let queue=Promise.resolve();
  function getMathJax() {
    if(!loader) loader=new Promise(resolve=>{
      // The same renderer is used in the existing teacher panel. Math is
      // processed locally; expressions are not sent to the script host.
      window.MathJax={tex:{inlineMath:[["\\(","\\)"]]},startup:{typeset:false}};
      const script=document.createElement("script");
      script.src="https://cdn.jsdelivr.net/npm/mathjax@4/tex-chtml.js";
      script.async=true;
      script.referrerPolicy="no-referrer";
      script.onload=async()=>{
        try {
          await window.MathJax.startup.promise;
          resolve(typeof window.MathJax.typesetPromise==="function" ? window.MathJax : null);
        } catch (_) {resolve(null);}
      };
      script.onerror=()=>resolve(null);
      document.head.append(script);
    });
    return loader;
  }
  function render(target, raw) {
    const source=String(raw??"");
    target.replaceChildren();
    let end=0;
    const formulas=[];
    for(const m of source.matchAll(formulaPattern)) {
      if(m.index>end)target.append(document.createTextNode(source.slice(end,m.index)));
      const tex=(m[1]??m[2]??m[3]??m[4]??"").trim().replace(/^\$+|\$+$/g,"");
      if(!tex) {target.append(document.createTextNode(m[0]));end=m.index+m[0].length;continue;}
      const span=document.createElement("span");
      span.className="student-feedback-formula";
      span.dir="ltr";
      span.textContent=readableFallback(tex);
      target.append(span);
      if(tex.length<=1500 && safeForMathJax(tex))formulas.push({span,tex});
      end=m.index+m[0].length;
    }
    if(end<source.length)target.append(document.createTextNode(source.slice(end)));
    if(formulas.length) {
      // Serializing typesetting avoids overlapping calls when several
      // result cards are displayed at once.
      const math=getMathJax();
      queue=queue.then(async()=>{
        const mj=await math;
        if(!mj)return;
        const live=formulas.filter(({span})=>span.isConnected);
        if(!live.length)return;
        for(const {span,tex} of live)span.textContent="\\("+tex+"\\)";
        try {
          await mj.typesetPromise(live.map(({span})=>span));
        } catch (_) {
          for(const {span,tex} of live)span.textContent=readableFallback(tex);
        }
      }).catch(()=>{});
    }
    return target;
  }
  function append(target, source) {
    const node=document.createElement("span");
    render(node,source);
    target.append(node);
    return node;
  }
  window.StudentFeedback={render,append};
})();
