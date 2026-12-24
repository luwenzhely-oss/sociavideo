import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { Play, Search, ShieldCheck, Globe2, Menu, X, ExternalLink, BarChart3, Plus, Trash2, LogOut, Link2, Clapperboard } from "lucide-react";
import "./style.css";

const PLATFORMS = ["All platforms","YouTube","TikTok","Instagram","Facebook","X","LinkedIn"];
const platformFor = (raw) => {
  try {
    const h = new URL(raw).hostname.toLowerCase().replace(/^www\\./,"");
    if (h.includes("youtube.com") || h === "youtu.be") return "YouTube";
    if (h.includes("tiktok.com")) return "TikTok";
    if (h.includes("instagram.com")) return "Instagram";
    if (h.includes("facebook.com") || h === "fb.watch") return "Facebook";
    if (h === "x.com" || h === "twitter.com") return "X";
    if (h.includes("linkedin.com")) return "LinkedIn";
  } catch {}
  return null;
};
const validHttp = (s) => { try { const u = new URL(s); return ["http:","https:"].includes(u.protocol); } catch { return false; } };
function embedFor(url, platform) {
  const enc = encodeURIComponent(url);
  if (platform === "YouTube") {
    let id = "";
    try { const u = new URL(url); id = u.hostname.includes("youtu.be") ? u.pathname.slice(1) : u.searchParams.get("v") || u.pathname.split("/").filter(Boolean).pop(); } catch {}
    return id ? { kind:"iframe", src:`https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` } : {kind:"link"};
  }
  if (platform === "Facebook") return {kind:"iframe", src:`https://www.facebook.com/plugins/video.php?href=${enc}&show_text=false&width=900`};
  if (platform === "TikTok") return {kind:"tiktok", src:url};
  if (platform === "Instagram") return {kind:"instagram", src:url};
  if (platform === "X") return {kind:"x", src:url};
  return {kind:"link", src:url};
}
async function api(url, options={}) {
  const r = await fetch(url, { headers: { "Content-Type":"application/json", ...(options.token ? {Authorization:`Bearer ${options.token}`} : {}) }, ...options, body: options.data ? JSON.stringify(options.data) : options.body });
  const data = await r.json().catch(()=>({}));
  if (!r.ok) throw new Error(data.error || "Request failed");
  return data;
}
function App() {
  const [url,setUrl] = useState("");
  const [video,setVideo] = useState(null);
  const [error,setError] = useState("");
  const [ads,setAds] = useState([]);
  const [seconds,setSeconds] = useState(10);
  const [unlocked,setUnlocked] = useState(false);
  const [filter,setFilter] = useState("All platforms");
  const [showAdmin,setShowAdmin] = useState(false);
  const [banner,setBanner] = useState(null);
  const [menu,setMenu] = useState(false);
  useEffect(()=>{ api("/api/ads").then(d=>{setAds(d.ads);setBanner(d.ads.find(a=>a.placement==="banner")||null)}).catch(()=>{}); },[]);
  useEffect(()=>{
    if (!video || unlocked) return;
    setSeconds(10);
    const timer = setInterval(()=>setSeconds(s=>{
      if (s<=1) { clearInterval(timer); setUnlocked(true); api("/api/events",{method:"POST",data:{eventType:"video_unlocked",platform:video.platform}}).catch(()=>{}); return 0; }
      return s-1;
    }),1000);
    return ()=>clearInterval(timer);
  },[video,unlocked]);
  const preAd = ads.find(a=>a.placement==="pre-roll") || ads[0];
  function submit(e) {
    e?.preventDefault(); setError("");
    const p = platformFor(url.trim());
    if (!validHttp(url.trim())) return setError("Please enter a valid https:// or http:// video URL.");
    if (!p) return setError("This URL is not from a currently supported platform.");
    setVideo({url:url.trim(),platform:p,embed:embedFor(url.trim(),p)});
    setUnlocked(false);
    if (preAd) api("/api/events",{method:"POST",data:{eventType:"ad_impression",adId:preAd.id,platform:p}}).catch(()=>{});
    api("/api/events",{method:"POST",data:{eventType:"video_open",platform:p}}).catch(()=>{});
  }
  function reset() { setVideo(null); setUrl(""); setUnlocked(false); }
  return <div className="app-shell">
    <header className="topbar"><div className="brand" onClick={reset}><span className="brand-icon"><Play size={19} fill="currentColor"/></span><span>social<span className="brand-accent">video</span></span></div>
      <nav className={menu?"nav open":"nav"}>{PLATFORMS.slice(1).map(p=><button key={p} className="nav-link" onClick={()=>{setFilter(p);setMenu(false)}}>{p}</button>)}</nav>
      <div className="top-actions"><span className="global-pill"><Globe2 size={14}/> GLOBAL</span><button className="admin-link" onClick={()=>setShowAdmin(true)}>Admin</button><button className="mobile-menu" onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button></div>
    </header>
    <main>
      <section className="hero">
        <div className="eyebrow"><span className="pulse"/> ONE PLACE. MANY PLATFORMS.</div>
        <h1>Your social video.<br/><span>All in one place.</span></h1>
        <p className="hero-copy">Bring public videos from the social platforms you love into one simple viewing experience.</p>
        <form className="url-form" onSubmit={submit}><Link2 size={19}/><input value={url} onChange={e=>setUrl(e.target.value)} placeholder="Paste a video link from YouTube, TikTok, Instagram..." aria-label="Video URL"/><button type="submit"><Play size={16} fill="currentColor"/> Watch video</button></form>
        {error && <div className="error">{error}</div>}
        <div className="platform-row">{PLATFORMS.slice(1).map((p,i)=><span key={p} className="platform-chip"><span className={`platform-dot dot-${i}`}/>{p}</span>)}</div>
      </section>
      {banner && <a className="banner-ad" href={validHttp(banner.click_url)?banner.click_url:"#"} target="_blank" rel="noreferrer"><span className="ad-label">ADVERTISEMENT</span><div><strong>{banner.title}</strong><p>{banner.body}</p></div><span className="ad-cta">Learn more <ExternalLink size={14}/></span></a>}
      {video ? <section className="watch-section">
        <div className="section-heading"><div><div className="eyebrow">NOW WATCHING</div><h2>{video.platform} video</h2></div><button className="ghost-button" onClick={reset}>Change video</button></div>
        <div className="player-wrap">
          {unlocked ? <VideoEmbed video={video}/> : <div className="ad-gate">
            <div className="ad-gate-top"><span className="ad-label">ADVERTISEMENT</span><span className="countdown">Video available in <b>00:{String(seconds).padStart(2,"0")}</b></span></div>
            <div className="ad-content">{preAd?.type==="image" && preAd.media_url ? <img src={preAd.media_url} alt={preAd.title}/> : preAd?.type==="video" && preAd.media_url ? <video src={preAd.media_url} autoPlay muted playsInline/> : <div className="ad-placeholder"><span className="ad-spark">✦</span><h3>{preAd?.title || "Discover our sponsors"}</h3><p>{preAd?.body || "A short message from our advertising partners."}</p>{preAd?.click_url && validHttp(preAd.click_url) && <a href={preAd.click_url} target="_blank" rel="noreferrer">Learn more <ExternalLink size={14}/></a>}</div>}</div>
            <div className="ad-gate-foot"><span><ShieldCheck size={15}/> Your video will unlock automatically</span><span>PRE-ROLL · 10 SECONDS</span></div>
          </div>}
        </div>
        <p className="player-note">Content is hosted by the original platform. Playback availability depends on the source platform's embed settings and permissions.</p>
      </section> : <section className="discover">
        <div className="section-heading"><div><div className="eyebrow">EXPLORE THE WEB</div><h2>One link away from watching</h2></div><span className="live-tag"><span className="pulse"/> READY TO PLAY</span></div>
        <div className="feature-grid"><div className="feature-card feature-main"><div className="feature-art art-blue"><Clapperboard size={45}/><span className="art-orbit"/></div><div><span className="card-kicker">SIMPLE & FAST</span><h3>Paste a link.<br/>Press play.</h3><p>No account required to start watching public, embeddable videos.</p></div></div>
          <div className="feature-card"><div className="feature-icon"><Globe2/></div><h3>Made for everywhere</h3><p>A global-first experience with a clean, responsive interface.</p></div>
          <div className="feature-card"><div className="feature-icon"><ShieldCheck/></div><h3>Creator-first embeds</h3><p>Videos stay on their original platforms. We don't re-host source content.</p></div></div>
      </section>}
      <section className="how-strip"><div><span className="step-no">01</span><b>Paste any supported link</b><small>Use a public video or post URL.</small></div><div><span className="step-no">02</span><b>View a short sponsor message</b><small>10-second pre-roll supports the service.</small></div><div><span className="step-no">03</span><b>Watch on the original platform</b><small>Embedded playback where permitted.</small></div></section>
    </main>
    <footer><div className="brand small"><span className="brand-icon"><Play size={14} fill="currentColor"/></span>social<span className="brand-accent">video</span></div><span>© {new Date().getFullYear()} SocialVideo. Built for the open web.</span><span className="footer-links">Privacy · Terms · Advertise</span></footer>
    {showAdmin && <Admin onClose={()=>setShowAdmin(false)}/>}
  </div>;
}
function VideoEmbed({video}) {
  const e=video.embed;
  if(e.kind==="iframe") return <iframe className="video-frame" src={e.src} title={`${video.platform} video`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/>;
  if(e.kind==="tiktok") return <div className="social-embed"><blockquote className="tiktok-embed" cite={e.src} style={{maxWidth:605,minWidth:325}}><a href={e.src}>View this video on TikTok</a></blockquote><script async src="https://www.tiktok.com/embed.js"/></div>;
  if(e.kind==="instagram") return <div className="social-embed"><blockquote className="instagram-media" data-instgrm-permalink={e.src} data-instgrm-version="14"><a href={e.src}>View this post on Instagram</a></blockquote><script async src="https://www.instagram.com/embed.js"/></div>;
  if(e.kind==="x") return <div className="social-embed"><blockquote className="twitter-tweet"><a href={e.src}>View this post on X</a></blockquote><script async src="https://platform.twitter.com/widgets.js" charSet="utf-8"/></div>;
  return <div className="link-fallback"><h3>Continue on {video.platform}</h3><p>This platform may restrict third-party embedded playback for this post.</p><a className="primary-button" href={video.url} target="_blank" rel="noreferrer">Open original video <ExternalLink size={16}/></a></div>;
}
function Admin({onClose}) {
  const [token,setToken]=useState(sessionStorage.getItem("sv_admin")||"");
  const [user,setUser]=useState("admin"),[pass,setPass]=useState("");
  const [err,setErr]=useState(""),[summary,setSummary]=useState(null),[ads,setAds]=useState([]);
  const [form,setForm]=useState({title:"",type:"text",media_url:"",click_url:"",body:"",active:true,placement:"pre-roll"});
  const [tab,setTab]=useState("overview");
  async function load(t=token) { try { const [s,a]=await Promise.all([api("/api/admin/summary",{token:t}),api("/api/admin/ads",{token:t})]);setSummary(s);setAds(a.ads);setErr(""); } catch(e){setErr(e.message);setToken("");sessionStorage.removeItem("sv_admin");} }
  useEffect(()=>{if(token)load(token)},[]);
  async function login(e){e.preventDefault();try{const d=await api("/api/admin/login",{method:"POST",data:{username:user,password:pass}});setToken(d.token);sessionStorage.setItem("sv_admin",d.token);load(d.token);}catch(e){setErr(e.message)}}
  async function save(e){e.preventDefault();try{await api("/api/admin/ads",{method:"POST",token,data:form});setForm({title:"",type:"text",media_url:"",click_url:"",body:"",active:true,placement:"pre-roll"});load();}catch(e){setErr(e.message)}}
  async function toggle(ad){await api(`/api/admin/ads/${ad.id}`,{method:"PATCH",token,data:{active:!ad.active}});load();}
  async function remove(id){if(confirm("Delete this ad?")){await api(`/api/admin/ads/${id}`,{method:"DELETE",token});load();}}
  return <div className="modal-backdrop"><div className="admin-modal"><div className="admin-head"><div><div className="eyebrow">CONTROL CENTER</div><h2>Admin dashboard</h2></div><button className="icon-button" onClick={onClose}><X/></button></div>
    {!token ? <form className="login-form" onSubmit={login}><p>Sign in to manage ads and view performance.</p><label>Username<input value={user} onChange={e=>setUser(e.target.value)}/></label><label>Password<input type="password" value={pass} onChange={e=>setPass(e.target.value)}/></label>{err&&<div className="error">{err}</div>}<button className="primary-button">Sign in</button><small>Admin credentials are configured securely in Cloudflare Worker settings.</small></form> :
    <><div className="admin-tabs"><button className={tab==="overview"?"selected":""} onClick={()=>setTab("overview")}>Overview</button><button className={tab==="ads"?"selected":""} onClick={()=>setTab("ads")}>Ad manager</button><button className="logout" onClick={()=>{setToken("");sessionStorage.removeItem("sv_admin")}}><LogOut size={14}/> Sign out</button></div>
    {err&&<div className="error">{err}</div>}
    {tab==="overview" ? <><div className="stats-grid"><div><small>Video unlocks</small><strong>{summary?.totalPlays??0}</strong></div><div><small>Ad impressions</small><strong>{summary?.impressions??0}</strong></div><div><small>Active ad campaigns</small><strong>{ads.filter(a=>a.active).length}</strong></div></div><h3 className="admin-subtitle">Platform activity</h3><div className="platform-stats">{(summary?.platforms||[]).map(p=><div key={p.platform}><span>{p.platform}</span><b>{p.count}</b></div>)}{!summary?.platforms?.length&&<p>No activity yet. Share your site to start collecting events.</p>}</div></> :
    <div className="ad-manager"><form className="ad-form" onSubmit={save}><h3>Create an ad</h3><label>Ad title<input required value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label><div className="form-two"><label>Format<select value={form.type} onChange={e=>setForm({...form,type:e.target.value})}><option value="text">Text</option><option value="image">Image</option><option value="video">Video</option></select></label><label>Placement<select value={form.placement} onChange={e=>setForm({...form,placement:e.target.value})}><option value="pre-roll">10s pre-roll</option><option value="banner">Homepage banner</option></select></label></div><label>Message<input value={form.body} onChange={e=>setForm({...form,body:e.target.value})}/></label><label>Media URL (image/video)<input value={form.media_url} onChange={e=>setForm({...form,media_url:e.target.value})}/></label><label>Click-through URL<input value={form.click_url} onChange={e=>setForm({...form,click_url:e.target.value})}/></label><button className="primary-button"><Plus size={16}/> Save ad</button></form><div className="ad-list"><h3>Existing ads</h3>{ads.map(a=><div className="ad-row" key={a.id}><div><b>{a.title}</b><small>{a.placement} · {a.type}</small></div><button className={a.active?"status-on":"status-off"} onClick={()=>toggle(a)}>{a.active?"Active":"Paused"}</button><button className="icon-button danger" onClick={()=>remove(a.id)}><Trash2 size={15}/></button></div>)}{!ads.length&&<p>No ads created yet.</p>}</div></div>}</>}
  </div></div>;
}
createRoot(document.getElementById("root")).render(<App/>);
