var R=globalThis,z=R.ShadowRoot&&(R.ShadyCSS===void 0||R.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,j=Symbol(),it=new WeakMap,P=class{constructor(t,e,s){if(this._$cssResult$=!0,s!==j)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=t,this.t=e}get styleSheet(){let t=this.o,e=this.t;if(z&&t===void 0){let s=e!==void 0&&e.length===1;s&&(t=it.get(e)),t===void 0&&((this.o=t=new CSSStyleSheet).replaceSync(this.cssText),s&&it.set(e,t))}return t}toString(){return this.cssText}},nt=o=>new P(typeof o=="string"?o:o+"",void 0,j),m=(o,...t)=>{let e=o.length===1?o[0]:t.reduce((s,r,a)=>s+(i=>{if(i._$cssResult$===!0)return i.cssText;if(typeof i=="number")return i;throw Error("Value passed to 'css' function must be a 'css' function result: "+i+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(r)+o[a+1],o[0]);return new P(e,o,j)},dt=(o,t)=>{if(z)o.adoptedStyleSheets=t.map(e=>e instanceof CSSStyleSheet?e:e.styleSheet);else for(let e of t){let s=document.createElement("style"),r=R.litNonce;r!==void 0&&s.setAttribute("nonce",r),s.textContent=e.cssText,o.appendChild(s)}},I=z?o=>o:o=>o instanceof CSSStyleSheet?(t=>{let e="";for(let s of t.cssRules)e+=s.cssText;return nt(e)})(o):o;var{is:St,defineProperty:wt,getOwnPropertyDescriptor:Et,getOwnPropertyNames:kt,getOwnPropertySymbols:Ct,getPrototypeOf:Pt}=Object,B=globalThis,lt=B.trustedTypes,Ht=lt?lt.emptyScript:"",Ut=B.reactiveElementPolyfillSupport,H=(o,t)=>o,V={toAttribute(o,t){switch(t){case Boolean:o=o?Ht:null;break;case Object:case Array:o=o==null?o:JSON.stringify(o)}return o},fromAttribute(o,t){let e=o;switch(t){case Boolean:e=o!==null;break;case Number:e=o===null?null:Number(o);break;case Object:case Array:try{e=JSON.parse(o)}catch{e=null}}return e}},ht=(o,t)=>!St(o,t),ct={attribute:!0,type:String,converter:V,reflect:!1,useDefault:!1,hasChanged:ht};Symbol.metadata??=Symbol("metadata"),B.litPropertyMetadata??=new WeakMap;var $=class extends HTMLElement{static addInitializer(t){this._$Ei(),(this.l??=[]).push(t)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(t,e=ct){if(e.state&&(e.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(t)&&((e=Object.create(e)).wrapped=!0),this.elementProperties.set(t,e),!e.noAccessor){let s=Symbol(),r=this.getPropertyDescriptor(t,s,e);r!==void 0&&wt(this.prototype,t,r)}}static getPropertyDescriptor(t,e,s){let{get:r,set:a}=Et(this.prototype,t)??{get(){return this[e]},set(i){this[e]=i}};return{get:r,set(i){let h=r?.call(this);a?.call(this,i),this.requestUpdate(t,h,s)},configurable:!0,enumerable:!0}}static getPropertyOptions(t){return this.elementProperties.get(t)??ct}static _$Ei(){if(this.hasOwnProperty(H("elementProperties")))return;let t=Pt(this);t.finalize(),t.l!==void 0&&(this.l=[...t.l]),this.elementProperties=new Map(t.elementProperties)}static finalize(){if(this.hasOwnProperty(H("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(H("properties"))){let e=this.properties,s=[...kt(e),...Ct(e)];for(let r of s)this.createProperty(r,e[r])}let t=this[Symbol.metadata];if(t!==null){let e=litPropertyMetadata.get(t);if(e!==void 0)for(let[s,r]of e)this.elementProperties.set(s,r)}this._$Eh=new Map;for(let[e,s]of this.elementProperties){let r=this._$Eu(e,s);r!==void 0&&this._$Eh.set(r,e)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(t){let e=[];if(Array.isArray(t)){let s=new Set(t.flat(1/0).reverse());for(let r of s)e.unshift(I(r))}else t!==void 0&&e.push(I(t));return e}static _$Eu(t,e){let s=e.attribute;return s===!1?void 0:typeof s=="string"?s:typeof t=="string"?t.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(t=>this.enableUpdating=t),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(t=>t(this))}addController(t){(this._$EO??=new Set).add(t),this.renderRoot!==void 0&&this.isConnected&&t.hostConnected?.()}removeController(t){this._$EO?.delete(t)}_$E_(){let t=new Map,e=this.constructor.elementProperties;for(let s of e.keys())this.hasOwnProperty(s)&&(t.set(s,this[s]),delete this[s]);t.size>0&&(this._$Ep=t)}createRenderRoot(){let t=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return dt(t,this.constructor.elementStyles),t}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(t=>t.hostConnected?.())}enableUpdating(t){}disconnectedCallback(){this._$EO?.forEach(t=>t.hostDisconnected?.())}attributeChangedCallback(t,e,s){this._$AK(t,s)}_$ET(t,e){let s=this.constructor.elementProperties.get(t),r=this.constructor._$Eu(t,s);if(r!==void 0&&s.reflect===!0){let a=(s.converter?.toAttribute!==void 0?s.converter:V).toAttribute(e,s.type);this._$Em=t,a==null?this.removeAttribute(r):this.setAttribute(r,a),this._$Em=null}}_$AK(t,e){let s=this.constructor,r=s._$Eh.get(t);if(r!==void 0&&this._$Em!==r){let a=s.getPropertyOptions(r),i=typeof a.converter=="function"?{fromAttribute:a.converter}:a.converter?.fromAttribute!==void 0?a.converter:V;this._$Em=r;let h=i.fromAttribute(e,a.type);this[r]=h??this._$Ej?.get(r)??h,this._$Em=null}}requestUpdate(t,e,s,r=!1,a){if(t!==void 0){let i=this.constructor;if(r===!1&&(a=this[t]),s??=i.getPropertyOptions(t),!((s.hasChanged??ht)(a,e)||s.useDefault&&s.reflect&&a===this._$Ej?.get(t)&&!this.hasAttribute(i._$Eu(t,s))))return;this.C(t,e,s)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(t,e,{useDefault:s,reflect:r,wrapped:a},i){s&&!(this._$Ej??=new Map).has(t)&&(this._$Ej.set(t,i??e??this[t]),a!==!0||i!==void 0)||(this._$AL.has(t)||(this.hasUpdated||s||(e=void 0),this._$AL.set(t,e)),r===!0&&this._$Em!==t&&(this._$Eq??=new Set).add(t))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(e){Promise.reject(e)}let t=this.scheduleUpdate();return t!=null&&await t,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[r,a]of this._$Ep)this[r]=a;this._$Ep=void 0}let s=this.constructor.elementProperties;if(s.size>0)for(let[r,a]of s){let{wrapped:i}=a,h=this[r];i!==!0||this._$AL.has(r)||h===void 0||this.C(r,void 0,a,h)}}let t=!1,e=this._$AL;try{t=this.shouldUpdate(e),t?(this.willUpdate(e),this._$EO?.forEach(s=>s.hostUpdate?.()),this.update(e)):this._$EM()}catch(s){throw t=!1,this._$EM(),s}t&&this._$AE(e)}willUpdate(t){}_$AE(t){this._$EO?.forEach(e=>e.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(t)),this.updated(t)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(t){return!0}update(t){this._$Eq&&=this._$Eq.forEach(e=>this._$ET(e,this[e])),this._$EM()}updated(t){}firstUpdated(t){}};$.elementStyles=[],$.shadowRootOptions={mode:"open"},$[H("elementProperties")]=new Map,$[H("finalized")]=new Map,Ut?.({ReactiveElement:$}),(B.reactiveElementVersions??=[]).push("2.1.2");var Y=globalThis,pt=o=>o,D=Y.trustedTypes,ut=D?D.createPolicy("lit-html",{createHTML:o=>o}):void 0,$t="$lit$",x=`lit$${Math.random().toFixed(9).slice(2)}$`,yt="?"+x,Tt=`<${yt}>`,S=document,T=()=>S.createComment(""),O=o=>o===null||typeof o!="object"&&typeof o!="function",Z=Array.isArray,Ot=o=>Z(o)||typeof o?.[Symbol.iterator]=="function",q=`[ 	
\f\r]`,U=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,ft=/-->/g,mt=/>/g,_=RegExp(`>|${q}(?:([^\\s"'>=/]+)(${q}*=${q}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),bt=/'/g,vt=/"/g,xt=/^(?:script|style|textarea|title)$/i,Q=o=>(t,...e)=>({_$litType$:o,strings:t,values:e}),l=Q(1),jt=Q(2),It=Q(3),w=Symbol.for("lit-noChange"),n=Symbol.for("lit-nothing"),gt=new WeakMap,A=S.createTreeWalker(S,129);function _t(o,t){if(!Z(o)||!o.hasOwnProperty("raw"))throw Error("invalid template strings array");return ut!==void 0?ut.createHTML(t):t}var Lt=(o,t)=>{let e=o.length-1,s=[],r,a=t===2?"<svg>":t===3?"<math>":"",i=U;for(let h=0;h<e;h++){let d=o[h],p,f,c=-1,g=0;for(;g<d.length&&(i.lastIndex=g,f=i.exec(d),f!==null);)g=i.lastIndex,i===U?f[1]==="!--"?i=ft:f[1]!==void 0?i=mt:f[2]!==void 0?(xt.test(f[2])&&(r=RegExp("</"+f[2],"g")),i=_):f[3]!==void 0&&(i=_):i===_?f[0]===">"?(i=r??U,c=-1):f[1]===void 0?c=-2:(c=i.lastIndex-f[2].length,p=f[1],i=f[3]===void 0?_:f[3]==='"'?vt:bt):i===vt||i===bt?i=_:i===ft||i===mt?i=U:(i=_,r=void 0);let y=i===_&&o[h+1].startsWith("/>")?" ":"";a+=i===U?d+Tt:c>=0?(s.push(p),d.slice(0,c)+$t+d.slice(c)+x+y):d+x+(c===-2?h:y)}return[_t(o,a+(o[e]||"<?>")+(t===2?"</svg>":t===3?"</math>":"")),s]},L=class o{constructor({strings:t,_$litType$:e},s){let r;this.parts=[];let a=0,i=0,h=t.length-1,d=this.parts,[p,f]=Lt(t,e);if(this.el=o.createElement(p,s),A.currentNode=this.el.content,e===2||e===3){let c=this.el.content.firstChild;c.replaceWith(...c.childNodes)}for(;(r=A.nextNode())!==null&&d.length<h;){if(r.nodeType===1){if(r.hasAttributes())for(let c of r.getAttributeNames())if(c.endsWith($t)){let g=f[i++],y=r.getAttribute(c).split(x),M=/([.?@])?(.*)/.exec(g);d.push({type:1,index:a,name:M[2],strings:y,ctor:M[1]==="."?F:M[1]==="?"?K:M[1]==="@"?J:C}),r.removeAttribute(c)}else c.startsWith(x)&&(d.push({type:6,index:a}),r.removeAttribute(c));if(xt.test(r.tagName)){let c=r.textContent.split(x),g=c.length-1;if(g>0){r.textContent=D?D.emptyScript:"";for(let y=0;y<g;y++)r.append(c[y],T()),A.nextNode(),d.push({type:2,index:++a});r.append(c[g],T())}}}else if(r.nodeType===8)if(r.data===yt)d.push({type:2,index:a});else{let c=-1;for(;(c=r.data.indexOf(x,c+1))!==-1;)d.push({type:7,index:a}),c+=x.length-1}a++}}static createElement(t,e){let s=S.createElement("template");return s.innerHTML=t,s}};function k(o,t,e=o,s){if(t===w)return t;let r=s!==void 0?e._$Co?.[s]:e._$Cl,a=O(t)?void 0:t._$litDirective$;return r?.constructor!==a&&(r?._$AO?.(!1),a===void 0?r=void 0:(r=new a(o),r._$AT(o,e,s)),s!==void 0?(e._$Co??=[])[s]=r:e._$Cl=r),r!==void 0&&(t=k(o,r._$AS(o,t.values),r,s)),t}var W=class{constructor(t,e){this._$AV=[],this._$AN=void 0,this._$AD=t,this._$AM=e}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(t){let{el:{content:e},parts:s}=this._$AD,r=(t?.creationScope??S).importNode(e,!0);A.currentNode=r;let a=A.nextNode(),i=0,h=0,d=s[0];for(;d!==void 0;){if(i===d.index){let p;d.type===2?p=new N(a,a.nextSibling,this,t):d.type===1?p=new d.ctor(a,d.name,d.strings,this,t):d.type===6&&(p=new G(a,this,t)),this._$AV.push(p),d=s[++h]}i!==d?.index&&(a=A.nextNode(),i++)}return A.currentNode=S,r}p(t){let e=0;for(let s of this._$AV)s!==void 0&&(s.strings!==void 0?(s._$AI(t,s,e),e+=s.strings.length-2):s._$AI(t[e])),e++}},N=class o{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(t,e,s,r){this.type=2,this._$AH=n,this._$AN=void 0,this._$AA=t,this._$AB=e,this._$AM=s,this.options=r,this._$Cv=r?.isConnected??!0}get parentNode(){let t=this._$AA.parentNode,e=this._$AM;return e!==void 0&&t?.nodeType===11&&(t=e.parentNode),t}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(t,e=this){t=k(this,t,e),O(t)?t===n||t==null||t===""?(this._$AH!==n&&this._$AR(),this._$AH=n):t!==this._$AH&&t!==w&&this._(t):t._$litType$!==void 0?this.$(t):t.nodeType!==void 0?this.T(t):Ot(t)?this.k(t):this._(t)}O(t){return this._$AA.parentNode.insertBefore(t,this._$AB)}T(t){this._$AH!==t&&(this._$AR(),this._$AH=this.O(t))}_(t){this._$AH!==n&&O(this._$AH)?this._$AA.nextSibling.data=t:this.T(S.createTextNode(t)),this._$AH=t}$(t){let{values:e,_$litType$:s}=t,r=typeof s=="number"?this._$AC(t):(s.el===void 0&&(s.el=L.createElement(_t(s.h,s.h[0]),this.options)),s);if(this._$AH?._$AD===r)this._$AH.p(e);else{let a=new W(r,this),i=a.u(this.options);a.p(e),this.T(i),this._$AH=a}}_$AC(t){let e=gt.get(t.strings);return e===void 0&&gt.set(t.strings,e=new L(t)),e}k(t){Z(this._$AH)||(this._$AH=[],this._$AR());let e=this._$AH,s,r=0;for(let a of t)r===e.length?e.push(s=new o(this.O(T()),this.O(T()),this,this.options)):s=e[r],s._$AI(a),r++;r<e.length&&(this._$AR(s&&s._$AB.nextSibling,r),e.length=r)}_$AR(t=this._$AA.nextSibling,e){for(this._$AP?.(!1,!0,e);t!==this._$AB;){let s=pt(t).nextSibling;pt(t).remove(),t=s}}setConnected(t){this._$AM===void 0&&(this._$Cv=t,this._$AP?.(t))}},C=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(t,e,s,r,a){this.type=1,this._$AH=n,this._$AN=void 0,this.element=t,this.name=e,this._$AM=r,this.options=a,s.length>2||s[0]!==""||s[1]!==""?(this._$AH=Array(s.length-1).fill(new String),this.strings=s):this._$AH=n}_$AI(t,e=this,s,r){let a=this.strings,i=!1;if(a===void 0)t=k(this,t,e,0),i=!O(t)||t!==this._$AH&&t!==w,i&&(this._$AH=t);else{let h=t,d,p;for(t=a[0],d=0;d<a.length-1;d++)p=k(this,h[s+d],e,d),p===w&&(p=this._$AH[d]),i||=!O(p)||p!==this._$AH[d],p===n?t=n:t!==n&&(t+=(p??"")+a[d+1]),this._$AH[d]=p}i&&!r&&this.j(t)}j(t){t===n?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,t??"")}},F=class extends C{constructor(){super(...arguments),this.type=3}j(t){this.element[this.name]=t===n?void 0:t}},K=class extends C{constructor(){super(...arguments),this.type=4}j(t){this.element.toggleAttribute(this.name,!!t&&t!==n)}},J=class extends C{constructor(t,e,s,r,a){super(t,e,s,r,a),this.type=5}_$AI(t,e=this){if((t=k(this,t,e,0)??n)===w)return;let s=this._$AH,r=t===n&&s!==n||t.capture!==s.capture||t.once!==s.once||t.passive!==s.passive,a=t!==n&&(s===n||r);r&&this.element.removeEventListener(this.name,this,s),a&&this.element.addEventListener(this.name,this,t),this._$AH=t}handleEvent(t){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,t):this._$AH.handleEvent(t)}},G=class{constructor(t,e,s){this.element=t,this.type=6,this._$AN=void 0,this._$AM=e,this.options=s}get _$AU(){return this._$AM._$AU}_$AI(t){k(this,t)}};var Nt=Y.litHtmlPolyfillSupport;Nt?.(L,N),(Y.litHtmlVersions??=[]).push("3.3.3");var At=(o,t,e)=>{let s=e?.renderBefore??t,r=s._$litPart$;if(r===void 0){let a=e?.renderBefore??null;s._$litPart$=r=new N(t.insertBefore(T(),a),a,void 0,e??{})}return r._$AI(o),r};var X=globalThis,u=class extends ${constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let t=super.createRenderRoot();return this.renderOptions.renderBefore??=t.firstChild,t}update(t){let e=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(t),this._$Do=At(e,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return w}};u._$litElement$=!0,u.finalized=!0,X.litElementHydrateSupport?.({LitElement:u});var Mt=X.litElementPolyfillSupport;Mt?.({LitElement:u});(X.litElementVersions??=[]).push("4.2.2");var b=m`
  :host {
    box-sizing: border-box;
    font-family: var(--sds-font-sans, system-ui, sans-serif);
    color: var(--sds-text, #131d27);
  }

  :host([hidden]) {
    display: none !important;
  }

  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }

  :focus-visible {
    outline: var(--sds-focus-outline, 2px dotted var(--sds-accent, #0f5ea8));
    outline-offset: var(--sds-focus-offset, 2px);
  }
`,E=m`
  .led {
    display: inline-block;
    width: 7px;
    height: 7px;
    border-radius: 999px;
    flex-shrink: 0;
    background: var(--sds-text-muted, #4a5d70);
  }
  .led[data-tone='ok'] {
    background: var(--sds-ok, #137a55);
  }
  .led[data-tone='warn'] {
    background: var(--sds-warn, #a86008);
  }
  .led[data-tone='err'] {
    background: var(--sds-err, #be2633);
  }
  .led[data-tone='accent'] {
    background: var(--sds-accent, #0f5ea8);
  }
`;function v(o,t){typeof customElements<"u"&&!customElements.get(o)&&customElements.define(o,t)}var tt=class extends u{static properties={brand:{type:String},href:{type:String},statusLabel:{type:String,attribute:"status-label"},statusTone:{type:String,attribute:"status-tone"},flat:{type:Boolean,reflect:!0}};static styles=[b,E,m`
      :host {
        display: block;
      }

      nav {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--sds-space-2, 0.5rem) var(--sds-space-4, 1rem);
        padding: var(--sds-space-2, 0.5rem) var(--sds-space-3, 0.75rem);
        background: var(--sds-surface, #f8fafc);
        border: var(--sds-border-width, 1px) solid var(--sds-border, #b3c2d1);
        border-radius: var(--sds-radius, 2px);
        box-shadow: var(--sds-shadow-panel, 2px 2px 0 rgba(43, 59, 77, 0.24));
        font-family: var(--sds-font-mono, ui-monospace, monospace);
        font-size: var(--sds-text-xs, 0.75rem);
      }

      :host([flat]) nav {
        box-shadow: none;
      }

      .left,
      .right {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sds-space-2, 0.5rem) var(--sds-space-3, 0.75rem);
        min-width: 0;
      }

      .brand {
        font-weight: 700;
        color: var(--sds-text, #131d27);
        text-decoration: none;
        letter-spacing: -0.01em;
      }

      a.brand:hover {
        color: var(--sds-accent, #0f5ea8);
        text-decoration: underline;
        text-underline-offset: 3px;
      }

      .sep {
        color: var(--sds-border-strong, #6b7f94);
        user-select: none;
      }

      .links {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sds-space-3, 0.75rem);
      }

      ::slotted(a) {
        color: var(--sds-link, #0f5ea8);
        text-decoration: underline;
        text-underline-offset: 3px;
        text-decoration-thickness: 1px;
      }

      ::slotted(a:hover) {
        text-decoration-thickness: 2px;
      }

      ::slotted(a[aria-current='page']) {
        color: var(--sds-text, #131d27);
        font-weight: 700;
        text-decoration: none;
        background: var(--sds-surface-subtle, #e5ecf2);
        padding: 1px 6px;
        border: 1px solid var(--sds-border, #b3c2d1);
        border-radius: var(--sds-radius, 2px);
      }

      .status {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 2px 7px;
        background: var(--sds-surface-subtle, #e5ecf2);
        border: 1px solid var(--sds-border, #b3c2d1);
        border-radius: var(--sds-radius, 2px);
        color: var(--sds-text-muted, #4a5d70);
      }
    `];constructor(){super(),this.brand="sds",this.href="/",this.statusLabel="",this.statusTone="ok",this.flat=!1}render(){let t=this.href?l`<a class="brand" part="brand" href=${this.href}><slot name="brand">${this.brand}</slot></a>`:l`<span class="brand" part="brand"><slot name="brand">${this.brand}</slot></span>`;return l`
      <nav part="bar" aria-label="Primary">
        <div class="left">
          ${t}
          <span class="sep" aria-hidden="true">/</span>
          <div class="links" part="links">
            <slot></slot>
          </div>
        </div>
        <div class="right" part="actions">
          ${this.statusLabel?l`
                <span class="status" part="status">
                  <span class="led" data-tone=${this.statusTone} aria-hidden="true"></span>
                  <span>${this.statusLabel}</span>
                </span>
              `:n}
          <slot name="actions"></slot>
        </div>
      </nav>
    `}};v("sds-nav",tt);var et=class extends u{static properties={heading:{type:String},meta:{type:String},status:{type:String},flat:{type:Boolean,reflect:!0},padding:{type:String,reflect:!0},_hasHeaderSlot:{type:Boolean,state:!0},_hasHeaderActions:{type:Boolean,state:!0},_hasFooterSlot:{type:Boolean,state:!0}};static styles=[b,E,m`
      :host {
        display: block;
      }

      .panel {
        background: var(--sds-surface, #f8fafc);
        border: var(--sds-border-width, 1px) solid var(--sds-border, #b3c2d1);
        border-radius: var(--sds-radius, 2px);
        box-shadow: var(--sds-shadow-panel, 2px 2px 0 rgba(43, 59, 77, 0.24));
        overflow: hidden;
      }

      :host([flat]) .panel {
        box-shadow: none;
      }

      .header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--sds-space-2, 0.5rem);
        padding: 0.45rem 0.7rem;
        background: var(--sds-surface-header, #dde6ee);
        border-bottom: 1px solid var(--sds-border, #b3c2d1);
        font-family: var(--sds-font-mono, ui-monospace, monospace);
        font-size: var(--sds-text-xs, 0.75rem);
        line-height: var(--sds-leading-tight, 1.25);
        letter-spacing: 0.01em;
      }

      .header[hidden] {
        display: none;
      }

      .header-left,
      .header-right {
        display: flex;
        align-items: center;
        gap: var(--sds-space-2, 0.5rem);
        min-width: 0;
      }

      .title {
        font-weight: 600;
        color: var(--sds-text, #131d27);
      }

      .meta {
        color: var(--sds-text-muted, #4a5d70);
        font-variant-numeric: tabular-nums;
      }

      .body {
        padding: var(--sds-panel-pad, var(--sds-space-4, 1rem));
      }

      :host([padding='none']) .body {
        padding: 0;
      }

      :host([padding='sm']) .body {
        padding: var(--sds-space-3, 0.75rem);
      }

      :host([padding='lg']) .body {
        padding: var(--sds-space-6, 1.5rem);
      }

      .footer {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--sds-space-2, 0.5rem);
        padding: 0.55rem 0.75rem;
        background: var(--sds-surface-subtle, #e5ecf2);
        border-top: 1px solid var(--sds-border, #b3c2d1);
      }

      .footer[hidden] {
        display: none;
      }
    `];constructor(){super(),this.heading="",this.meta="",this.status="",this.flat=!1,this.padding="md",this._hasHeaderSlot=!1,this._hasHeaderActions=!1,this._hasFooterSlot=!1}_onSlotChange(t,e){let s=t.target;this[e]=s.assignedNodes({flatten:!0}).some(r=>r.nodeType===Node.ELEMENT_NODE||r.textContent&&r.textContent.trim().length>0)}render(){let t=!!(this.heading||this.meta||this.status||this._hasHeaderSlot||this._hasHeaderActions);return l`
      <section class="panel" part="panel">
        <header class="header" part="header" ?hidden=${!t}>
          <div class="header-left">
            ${this.status?l`<span class="led" data-tone=${this.status} aria-hidden="true"></span>`:n}
            ${this.heading?l`<span class="title">${this.heading}</span>`:n}
            <slot name="header" @slotchange=${e=>this._onSlotChange(e,"_hasHeaderSlot")}></slot>
          </div>
          <div class="header-right">
            ${this.meta?l`<span class="meta">${this.meta}</span>`:n}
            <slot name="header-actions" @slotchange=${e=>this._onSlotChange(e,"_hasHeaderActions")}></slot>
          </div>
        </header>

        <div class="body" part="body">
          <slot></slot>
        </div>

        <footer class="footer" part="footer" ?hidden=${!this._hasFooterSlot}>
          <slot name="footer" @slotchange=${e=>this._onSlotChange(e,"_hasFooterSlot")}></slot>
        </footer>
      </section>
    `}};v("sds-panel",et);var st=class extends u{static formAssociated=!0;static properties={variant:{type:String,reflect:!0},size:{type:String,reflect:!0},type:{type:String},disabled:{type:Boolean,reflect:!0},loading:{type:Boolean,reflect:!0},href:{type:String},target:{type:String},rel:{type:String}};static styles=[b,m`
      :host {
        display: inline-block;
      }

      .control {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.4rem;
        padding: var(--sds-control-py, 0.375rem) var(--sds-control-px, 0.75rem);
        font-family: var(--sds-font-mono, ui-monospace, monospace);
        font-size: var(--sds-text-xs, 0.75rem);
        font-weight: 500;
        line-height: 1.25;
        text-decoration: none;
        white-space: nowrap;
        user-select: none;
        cursor: pointer;
        color: var(--sds-text, #131d27);
        background: var(--sds-surface, #f8fafc);
        border: var(--sds-border-width, 1px) solid var(--sds-border-strong, #6b7f94);
        border-radius: var(--sds-radius, 2px);
        box-shadow: var(--sds-shadow-control, 2px 2px 0 var(--sds-border-strong, #6b7f94));
        transition:
          transform var(--sds-duration-press, 60ms) var(--sds-ease, ease),
          box-shadow var(--sds-duration-press, 60ms) var(--sds-ease, ease),
          background-color var(--sds-duration-fast, 120ms) var(--sds-ease, ease),
          border-color var(--sds-duration-fast, 120ms) var(--sds-ease, ease);
      }

      :host([size='sm']) .control {
        padding: 0.22rem 0.55rem;
        font-size: var(--sds-text-xs, 0.75rem);
      }

      .control:hover:not(:disabled):not([aria-disabled='true']) {
        border-color: var(--sds-accent, #0f5ea8);
        background: var(--sds-surface-subtle, #e5ecf2);
      }

      .control:active:not(:disabled):not([aria-disabled='true']) {
        box-shadow: var(--sds-shadow-control-active, 0px 0px 0 transparent);
        transform: translate(var(--sds-press-x, 2px), var(--sds-press-y, 2px));
      }

      /* Primary variant */
      :host([variant='primary']) .control {
        background: var(--sds-accent, #0f5ea8);
        color: var(--sds-accent-fg, #f8fafc);
        border-color: var(--sds-accent-hover, #0b4b88);
        box-shadow: var(--sds-shadow-control-primary, 2px 2px 0 var(--sds-shadow-color, #2b3b4d));
      }

      :host([variant='primary']) .control:hover:not(:disabled):not([aria-disabled='true']) {
        background: var(--sds-accent-hover, #0b4b88);
        border-color: var(--sds-accent-hover, #0b4b88);
      }

      /* Danger variant */
      :host([variant='danger']) .control {
        background: var(--sds-err-subtle, #fbe3e5);
        color: var(--sds-err, #be2633);
        border-color: var(--sds-err, #be2633);
        box-shadow: 2px 2px 0 var(--sds-err, #be2633);
      }

      :host([variant='danger']) .control:hover:not(:disabled):not([aria-disabled='true']) {
        background: var(--sds-err, #be2633);
        color: var(--sds-accent-fg, #f8fafc);
      }

      /* Ghost variant */
      :host([variant='ghost']) .control {
        background: transparent;
        border-color: transparent;
        box-shadow: none;
        color: var(--sds-text-muted, #4a5d70);
      }

      :host([variant='ghost']) .control:hover:not(:disabled):not([aria-disabled='true']) {
        background: var(--sds-surface-subtle, #e5ecf2);
        border-color: var(--sds-border, #b3c2d1);
        color: var(--sds-text, #131d27);
      }

      :host([variant='ghost']) .control:active:not(:disabled):not([aria-disabled='true']) {
        transform: translateY(1px);
      }

      /* Disabled / Loading */
      .control:disabled,
      .control[aria-disabled='true'] {
        opacity: 0.52;
        cursor: not-allowed;
        box-shadow: none;
      }

      .spinner {
        display: inline-block;
        width: 0.65rem;
        height: 0.65rem;
        border: 1.5px solid currentColor;
        border-right-color: transparent;
        border-radius: 999px;
        animation: sds-spin 650ms linear infinite;
      }

      @keyframes sds-spin {
        to {
          transform: rotate(360deg);
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .spinner {
          animation: none;
        }
      }
    `];constructor(){super(),this.variant="default",this.size="md",this.type="button",this.disabled=!1,this.loading=!1,this.href="",this.target="",this.rel="",this._internals=typeof this.attachInternals=="function"?this.attachInternals():null}_handleClick(t){if(this.disabled||this.loading){t.preventDefault(),t.stopImmediatePropagation();return}!this.href&&this._internals&&this._internals.form&&(this.type==="submit"?this._internals.form.requestSubmit():this.type==="reset"&&this._internals.form.reset())}render(){let t=this.disabled||this.loading,e=l`
      ${this.loading?l`<span class="spinner" aria-hidden="true"></span>`:l`<slot name="prefix"></slot>`}
      <slot></slot>
      <slot name="suffix"></slot>
    `;if(this.href){let s=this.rel||(this.target==="_blank"?"noopener noreferrer":void 0);return l`
        <a
          class="control"
          part="control"
          href=${t?n:this.href}
          target=${this.target||n}
          rel=${s||n}
          aria-disabled=${t?"true":n}
          aria-busy=${this.loading?"true":n}
          tabindex=${t?"-1":n}
          @click=${this._handleClick}
        >
          ${e}
        </a>
      `}return l`
      <button
        class="control"
        part="control"
        type=${this.type}
        ?disabled=${t}
        aria-busy=${this.loading?"true":n}
        @click=${this._handleClick}
      >
        ${e}
      </button>
    `}};v("sds-button",st);var rt=class extends u{static properties={tone:{type:String,reflect:!0},dot:{type:Boolean,reflect:!0},bracketed:{type:Boolean,reflect:!0}};static styles=[b,E,m`
      :host {
        display: inline-block;
        vertical-align: middle;
      }

      .badge {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        padding: 0.1rem 0.45rem;
        font-family: var(--sds-font-mono, ui-monospace, monospace);
        font-size: var(--sds-text-xs, 0.75rem);
        line-height: 1.35;
        font-variant-numeric: tabular-nums;
        color: var(--sds-text-muted, #4a5d70);
        background: var(--sds-surface-subtle, #e5ecf2);
        border: 1px solid var(--sds-border, #b3c2d1);
        border-radius: var(--sds-radius, 2px);
        white-space: nowrap;
      }

      :host([tone='accent']) .badge {
        color: var(--sds-accent, #0f5ea8);
        background: var(--sds-accent-subtle, #e0eefb);
        border-color: color-mix(in srgb, var(--sds-accent, #0f5ea8) 45%, var(--sds-border, #b3c2d1));
      }

      :host([tone='ok']) .badge {
        color: var(--sds-ok, #137a55);
        background: var(--sds-ok-subtle, #dff3eb);
        border-color: color-mix(in srgb, var(--sds-ok, #137a55) 45%, var(--sds-border, #b3c2d1));
      }

      :host([tone='warn']) .badge {
        color: var(--sds-warn, #a86008);
        background: var(--sds-warn-subtle, #fbf0dc);
        border-color: color-mix(in srgb, var(--sds-warn, #a86008) 45%, var(--sds-border, #b3c2d1));
      }

      :host([tone='err']) .badge {
        color: var(--sds-err, #be2633);
        background: var(--sds-err-subtle, #fbe3e5);
        border-color: color-mix(in srgb, var(--sds-err, #be2633) 45%, var(--sds-border, #b3c2d1));
      }

      :host([bracketed]) .badge {
        background: transparent;
        border-color: transparent;
        padding: 0 0.1rem;
      }

      .bracket {
        color: var(--sds-border-strong, #6b7f94);
        user-select: none;
      }
    `];constructor(){super(),this.tone="neutral",this.dot=!1,this.bracketed=!1}render(){let t=this.tone==="neutral"?"idle":this.tone;return l`
      <span class="badge" part="badge">
        ${this.bracketed?l`<span class="bracket" aria-hidden="true">[</span>`:n}
        ${this.dot?l`<span class="led" data-tone=${t} aria-hidden="true"></span>`:n}
        <slot></slot>
        ${this.bracketed?l`<span class="bracket" aria-hidden="true">]</span>`:n}
      </span>
    `}};v("sds-badge",rt);var ot=class extends u{static properties={label:{type:String},value:{type:String},delta:{type:String},tone:{type:String,reflect:!0}};static styles=[b,m`
      :host {
        display: block;
      }

      .stat {
        padding: 0.55rem 0.7rem;
        background: var(--sds-surface-subtle, #e5ecf2);
        border: 1px solid var(--sds-border, #b3c2d1);
        border-radius: var(--sds-radius, 2px);
        font-family: var(--sds-font-mono, ui-monospace, monospace);
        font-variant-numeric: tabular-nums;
      }

      .label {
        font-size: var(--sds-text-xs, 0.75rem);
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--sds-text-muted, #4a5d70);
      }

      .value {
        margin-top: 0.2rem;
        font-size: var(--sds-text-lg, 1.125rem);
        font-weight: 600;
        line-height: 1.2;
        color: var(--sds-text, #131d27);
      }

      :host([tone='accent']) .value {
        color: var(--sds-accent, #0f5ea8);
      }

      :host([tone='ok']) .value {
        color: var(--sds-ok, #137a55);
      }

      :host([tone='warn']) .value {
        color: var(--sds-warn, #a86008);
      }

      :host([tone='err']) .value {
        color: var(--sds-err, #be2633);
      }

      .delta {
        margin-top: 0.2rem;
        font-size: var(--sds-text-xs, 0.75rem);
        color: var(--sds-text-muted, #4a5d70);
      }
    `];constructor(){super(),this.label="",this.value="",this.delta="",this.tone="default"}render(){return l`
      <div class="stat" part="stat">
        ${this.label?l`<div class="label" part="label">${this.label}</div>`:n}
        <div class="value" part="value">${this.value||l`<slot></slot>`}</div>
        ${this.delta?l`<div class="delta" part="delta">${this.delta}</div>`:n}
      </div>
    `}};v("sds-stat",ot);var at=class extends u{static properties={tone:{type:String,reflect:!0},heading:{type:String},dismissible:{type:Boolean,reflect:!0}};static styles=[b,m`
      :host {
        display: block;
      }

      .callout {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: var(--sds-space-3, 0.75rem);
        padding: 0.65rem 0.85rem;
        background: var(--sds-accent-subtle, #e0eefb);
        border: 1px solid var(--sds-border, #b3c2d1);
        border-left: 3px solid var(--sds-accent, #0f5ea8);
        border-radius: var(--sds-radius, 2px);
        font-size: var(--sds-text-sm, 0.875rem);
        line-height: var(--sds-leading-snug, 1.4);
      }

      :host([tone='ok']) .callout {
        background: var(--sds-ok-subtle, #dff3eb);
        border-left-color: var(--sds-ok, #137a55);
      }

      :host([tone='warn']) .callout {
        background: var(--sds-warn-subtle, #fbf0dc);
        border-left-color: var(--sds-warn, #a86008);
      }

      :host([tone='err']) .callout {
        background: var(--sds-err-subtle, #fbe3e5);
        border-left-color: var(--sds-err, #be2633);
      }

      .content {
        min-width: 0;
        flex: 1 1 auto;
      }

      .heading {
        font-family: var(--sds-font-mono, ui-monospace, monospace);
        font-size: var(--sds-text-xs, 0.75rem);
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        margin-bottom: 0.2rem;
        color: var(--sds-text, #131d27);
      }

      .body {
        color: var(--sds-text, #131d27);
      }

      .dismiss {
        border: 1px solid transparent;
        background: transparent;
        color: var(--sds-text-muted, #4a5d70);
        font-family: var(--sds-font-mono, ui-monospace, monospace);
        font-size: var(--sds-text-sm, 0.875rem);
        line-height: 1;
        padding: 0.15rem 0.35rem;
        border-radius: var(--sds-radius, 2px);
        cursor: pointer;
        flex-shrink: 0;
      }

      .dismiss:hover {
        color: var(--sds-text, #131d27);
        border-color: var(--sds-border, #b3c2d1);
        background: var(--sds-surface, #f8fafc);
      }
    `];constructor(){super(),this.tone="info",this.heading="",this.dismissible=!1}_dismiss(){this.hidden=!0,this.dispatchEvent(new CustomEvent("sds-dismiss",{bubbles:!0,composed:!0}))}render(){let t=this.tone==="err"||this.tone==="warn"?"alert":"status";return l`
      <div class="callout" part="callout" role=${t}>
        <div class="content">
          ${this.heading?l`<div class="heading" part="heading">${this.heading}</div>`:n}
          <div class="body"><slot></slot></div>
        </div>
        ${this.dismissible?l`
              <button
                type="button"
                class="dismiss"
                part="dismiss"
                aria-label="Dismiss notice"
                @click=${this._dismiss}
              >
                ×
              </button>
            `:n}
      </div>
    `}};v("sds-callout",at);export{rt as SdsBadge,st as SdsButton,at as SdsCallout,tt as SdsNav,et as SdsPanel,ot as SdsStat,v as defineElement,E as sdsLedStyles,b as sdsSharedStyles};
