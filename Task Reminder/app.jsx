const {useEffect,useMemo,useRef,useState} = React;

// Storage and helpers
const STORAGE_KEY="eventflow.react.events";
const SESSION_KEY="eventflow.react.session";
const LOGIN_USER="admin";
const LOGIN_PASS="Admin@123";
const DAY=24*60*60*1000;
const pad=n=>String(n).padStart(2,"0");
const normalize=s=>(s||"").trim().replace(/\s+/g," ");
const createId=()=>`EVT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2,6).toUpperCase()}`;
const emptyDraft=()=>({title:"",startsAt:"",people:"",description:""});
const loadJSON=(k,f)=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):f}catch{return f}};
const saveJSON=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const formatStamp=ts=>{const d=new Date(ts);return `${pad(d.getMonth()+1)}/${pad(d.getDate())}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`};
const toInputValue=ts=>{const d=new Date(ts);return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`};
const readDateTime=value=>{if(!value)return{ok:false,error:"Pick a date and time."};const dt=new Date(value);if(Number.isNaN(dt.getTime()))return{ok:false,error:"Pick a valid date and time."};if(dt.getTime()<Date.now())return{ok:false,error:"Past dates are not allowed."};return{ok:true,timestamp:dt.getTime()}};
const validateDraft=d=>{
  const errors={};
  const title=normalize(d.title),people=normalize(d.people),description=normalize(d.description);
  if(!title)errors.title="Event title is required.";
  if(!d.startsAt)errors.startsAt="Date and time are required.";
  if(!people)errors.people="People involved is required.";
  if(!description)errors.description="Description is required.";
  let timestamp=null;
  if(!errors.startsAt){const parsed=readDateTime(d.startsAt);if(!parsed.ok)errors.startsAt=parsed.error;else timestamp=parsed.timestamp;}
  return{valid:Object.keys(errors).length===0,errors,timestamp,cleaned:{title,people,description,startsAt:d.startsAt}};
};
const sortEvents=(list,mode)=>[...list].sort((a,b)=>{
  if(mode==="latest")return b.timestamp-a.timestamp;
  if(mode==="alpha")return a.title.localeCompare(b.title);
  if(mode==="created")return b.createdAt-a.createdAt;
  return a.timestamp-b.timestamp;
});

// Small presentational helpers
function Field({label,error,hint,children}){return <label className="grid gap-2"><span className="text-sm text-slate-300">{label}</span>{children}{hint?<span className="text-xs text-slate-400">{hint}</span>:null}{error?<span className="text-sm text-rose-300">{error}</span>:null}</label>}
function Input(props){return <input {...props} className={`w-full rounded-2xl border border-sky-400/15 bg-white/5 px-4 py-3 text-slate-100 outline-none transition duration-200 placeholder:text-slate-400/70 focus:border-sky-300/70 focus:ring-4 focus:ring-sky-300/10 ${props.className||""}`}/>}
function TextArea(props){return <textarea {...props} className={`w-full rounded-2xl border border-sky-400/15 bg-white/5 px-4 py-3 text-slate-100 outline-none transition duration-200 placeholder:text-slate-400/70 focus:border-sky-300/70 focus:ring-4 focus:ring-sky-300/10 ${props.className||""}`}/>}
function Button({variant="primary",className="",...props}){const styles=variant==="secondary"?"border border-white/10 bg-white/5 text-slate-100 hover:bg-white/10":variant==="danger"?"bg-rose-400 text-slate-950 hover:bg-rose-300":"bg-gradient-to-r from-sky-300 to-cyan-200 text-slate-950 hover:from-sky-200 hover:to-cyan-100";return <button {...props} className={`rounded-2xl px-4 py-3 font-semibold transition duration-200 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60 ${styles} ${className}`}/>;}
function Pill({children,tone="cyan"}){const toneClass=tone==="rose"?"border-rose-400/20 bg-rose-400/10 text-rose-200":tone==="slate"?"border-white/10 bg-white/5 text-slate-200":"border-sky-300/20 bg-sky-300/10 text-sky-100";return <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium ${toneClass}`}>{children}</span>}
function Toast({toast,onClose,onAction}){if(!toast)return null;return <div className="fixed bottom-4 right-4 z-50 animate-pop"><div className="glass w-[min(92vw,380px)] rounded-[24px] border border-sky-300/15 p-4 shadow-2xl"><div className="flex items-start justify-between gap-4"><div><p className="font-semibold text-slate-100">{toast.title}</p>{toast.detail?<p className="mt-1 text-sm text-slate-300">{toast.detail}</p>:null}</div><button onClick={onClose} className="text-slate-400 transition hover:text-slate-200">X</button></div>{toast.actionLabel?<div className="mt-4 flex justify-end"><Button variant="secondary" onClick={onAction} className="px-3 py-2 text-sm">{toast.actionLabel}</Button></div>:null}</div></div>}
function Modal({open,title,onClose,children}){if(!open)return null;return <div className="fixed inset-0 z-40 grid place-items-center bg-slate-950/70 p-4"><div className="glass animate-rise w-full max-w-3xl rounded-[28px] border border-sky-300/15 p-5"><div className="mb-4 flex items-start justify-between gap-4"><h3 className="text-xl font-semibold text-slate-50">{title}</h3><button onClick={onClose} className="text-slate-400 transition hover:text-slate-200">X</button></div>{children}</div></div>}
function EventForm({draft,setDraft,errors,onSubmit,submitLabel,loading,onCancel,compact=false,markDirty}){const update=(k,v)=>{markDirty&&markDirty();setDraft(p=>({...p,[k]:v}))};return <form onSubmit={onSubmit} className={`grid gap-4 ${compact?"":"rounded-[28px] border border-sky-300/10 bg-white/5 p-5"}`}><div className="grid gap-4 md:grid-cols-2"><Field label="Event Title" error={errors.title}><Input value={draft.title} onChange={e=>update("title",e.target.value)} placeholder="Quarterly planning session"/></Field><Field label="Date &amp; Time" error={errors.startsAt} hint="Native date/time picker"><Input type="datetime-local" step="1" value={draft.startsAt} onChange={e=>update("startsAt",e.target.value)}/></Field></div><Field label="People Involved" error={errors.people}><Input value={draft.people} onChange={e=>update("people",e.target.value)} placeholder="Team A, Maya, Eric"/></Field><Field label="Description" error={errors.description}><TextArea rows="4" value={draft.description} onChange={e=>update("description",e.target.value)} placeholder="Short event description"/></Field><div className="flex flex-wrap items-center gap-3"><Button type="submit" disabled={loading}>{loading?"Saving...":submitLabel}</Button>{onCancel?<Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>:null}</div></form>}

function App(){
  const [session,setSession]=useState(()=>loadJSON(SESSION_KEY,null));
  const [events,setEvents]=useState(()=>loadJSON(STORAGE_KEY,[]));
  const [route,setRoute]=useState(session?"dashboard":"login");
  const [login,setLogin]=useState({username:"",password:""});
  const [loginError,setLoginError]=useState("");
  const [addDraft,setAddDraft]=useState(emptyDraft());
  const [addSubmitted,setAddSubmitted]=useState(false);
  const [addLoading,setAddLoading]=useState(false);
  const [search,setSearch]=useState("");
  const [filter,setFilter]=useState("all");
  const [sort,setSort]=useState("soonest");
  const [edit,setEdit]=useState({open:false,eventId:null,draft:emptyDraft(),submitted:false,loading:false});
  const [deleteTarget,setDeleteTarget]=useState(null);
  const [toast,setToast]=useState(null);
  const notifiedRef=useRef(new Set());

  useEffect(()=>saveJSON(STORAGE_KEY,events),[events]);
  useEffect(()=>{if(session)saveJSON(SESSION_KEY,session);else localStorage.removeItem(SESSION_KEY)},[session]);
  useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(null),5000);return()=>clearTimeout(t)},[toast]);
  useEffect(()=>{
    if(!session)return;
    const scan=()=>{
      const now=Date.now(),limit=now+DAY;
      const soon=events.filter(e=>e.timestamp>now&&e.timestamp<=limit).sort((a,b)=>a.timestamp-b.timestamp);
      const fresh=soon.find(e=>!notifiedRef.current.has(e.id));
      if(fresh){notifiedRef.current.add(fresh.id);setToast({title:"Upcoming event",detail:`${fresh.title} starts at ${formatStamp(fresh.timestamp)}`,actionLabel:"View events",actionType:"navigate"});}
    };
    scan();
    const id=setInterval(scan,60000);
    return()=>clearInterval(id);
  },[events,session]);

  const stats=useMemo(()=>{const now=Date.now();return{total:events.length,upcoming:events.filter(e=>e.timestamp>=now).length,past:events.filter(e=>e.timestamp<now).length}},[events]);
  const upcomingWindow=useMemo(()=>{const now=Date.now();return [...events].filter(e=>e.timestamp>now&&e.timestamp-now<=DAY).sort((a,b)=>a.timestamp-b.timestamp)},[events]);
  const visibleEvents=useMemo(()=>{const now=Date.now(),q=search.trim().toLowerCase();const list=events.filter(e=>{const matches=!q||[e.title,e.people,e.description,e.id].join(" ").toLowerCase().includes(q);const matchesFilter=filter==="all"||(filter==="upcoming"&&e.timestamp>=now)||(filter==="past"&&e.timestamp<now);return matches&&matchesFilter});return sortEvents(list,sort)},[events,search,filter,sort]);
  const addValidation=useMemo(()=>validateDraft(addDraft),[addDraft]);
  const editValidation=useMemo(()=>validateDraft(edit.draft),[edit.draft]);
  const openToast=next=>setToast(next);

  const handleLogin=e=>{e.preventDefault();const username=normalize(login.username);const password=login.password;if(!username||!password){setLoginError("Enter both username and password.");return}if(username!==LOGIN_USER||password!==LOGIN_PASS){setLoginError("Invalid credentials. Try admin / Admin@123.");return}setLoginError("");setSession({username});setRoute("dashboard");openToast({title:"Login successful",detail:`Welcome back, ${username}.`});};
  const handleLogout=()=>{setSession(null);setRoute("login");setLogin({username:"",password:""});setLoginError("");openToast({title:"Logged out",detail:"You returned to the login screen."});};
  const handleAdd=e=>{e.preventDefault();setAddSubmitted(true);const result=validateDraft(addDraft);if(!result.valid)return;setAddLoading(true);setTimeout(()=>{const next={id:createId(),title:result.cleaned.title,startsAt:result.cleaned.startsAt,timestamp:result.timestamp,people:result.cleaned.people,description:result.cleaned.description,createdAt:Date.now()};setEvents(prev=>sortEvents([...prev,next],"soonest"));setAddDraft(emptyDraft());setAddSubmitted(false);setAddLoading(false);setRoute("events");openToast({title:"Event added",detail:`${next.title} was saved successfully.`});},420);};
  const openEdit=event=>setEdit({open:true,eventId:event.id,draft:{title:event.title,startsAt:toInputValue(event.timestamp),people:event.people,description:event.description},submitted:false,loading:false});
  const updateEditDraft=(k,v)=>setEdit(prev=>({...prev,draft:{...prev.draft,[k]:v}}));
  const handleEdit=e=>{e.preventDefault();setEdit(prev=>({...prev,submitted:true}));const result=validateDraft(edit.draft);if(!result.valid)return;setEdit(prev=>({...prev,loading:true}));setTimeout(()=>{setEvents(prev=>sortEvents(prev.map(event=>event.id===edit.eventId?{...event,title:result.cleaned.title,startsAt:result.cleaned.startsAt,timestamp:result.timestamp,people:result.cleaned.people,description:result.cleaned.description}:event),"soonest"));setEdit({open:false,eventId:null,draft:emptyDraft(),submitted:false,loading:false});openToast({title:"Event updated",detail:"Changes saved successfully."});},420);};
  const handleDelete=event=>{setEvents(prev=>prev.filter(item=>item.id!==event.id));setDeleteTarget(null);openToast({title:"Event deleted",detail:event.title,actionLabel:"Undo",actionType:"undo",onAction:()=>{setEvents(prev=>sortEvents([...prev,event],"soonest"));setToast(null);}});};

  if(!session){
    return <div className="min-h-screen px-4 py-6 text-slate-100 md:px-6"><div className="mx-auto grid min-h-[calc(100vh-3rem)] max-w-6xl items-center"><div className="glass grid gap-6 rounded-[32px] border border-sky-300/15 p-5 shadow-2xl md:grid-cols-[1.15fr_.85fr] md:p-7"><section className="rounded-[28px] border border-white/5 bg-black/20 p-6"><p className="text-xs uppercase tracking-[0.28em] text-sky-200/90">Event management system</p><h1 className="mt-4 text-4xl font-semibold leading-tight text-white md:text-6xl">EventFlow</h1><p className="mt-4 max-w-xl text-sm leading-7 text-slate-300 md:text-base">A glassmorphism event dashboard with login validation, sidebar navigation, event CRUD, search and sort tools, undo delete, and upcoming-event notifications.</p><div className="mt-6 flex flex-wrap gap-2"><Pill>React</Pill><Pill>Tailwind</Pill><Pill>localStorage</Pill></div></section><section className="rounded-[28px] border border-white/5 bg-white/5 p-6"><h2 className="text-2xl font-semibold text-white">Sign in</h2><p className="mt-2 text-sm text-slate-400">Demo credentials: admin / Admin@123</p><form onSubmit={handleLogin} className="mt-6 grid gap-4"><Field label="Username" error={loginError&&!normalize(login.username)?"Username is required.":""}><Input value={login.username} onChange={e=>setLogin(prev=>({...prev,username:e.target.value}))} placeholder="Enter username"/></Field><Field label="Password" error={loginError&&!login.password?"Password is required.":""}><Input type="password" value={login.password} onChange={e=>setLogin(prev=>({...prev,password:e.target.value}))} placeholder="Enter password"/></Field>{loginError?<p className="text-sm text-rose-300">{loginError}</p>:null}<Button type="submit">Login</Button></form></section></div></div></div>
  }

  const nav=[{id:"dashboard",label:"Dashboard"},{id:"add",label:"Add Event"},{id:"events",label:"View Events"}];

  return <div className="min-h-screen px-4 py-4 text-slate-100 md:px-6">
    <div className="mx-auto grid max-w-7xl gap-4 lg:grid-cols-[280px_1fr]">
      <aside className="glass animate-rise rounded-[30px] border border-sky-300/15 p-4 shadow-2xl lg:sticky lg:top-4 lg:h-[calc(100vh-2rem)] lg:p-5">
        <div className="flex items-center gap-3 border-b border-white/8 pb-4"><div className="grid h-12 w-12 place-items-center rounded-2xl border border-sky-300/25 bg-sky-300/10 text-lg font-bold text-sky-100">EF</div><div><h2 className="text-lg font-semibold text-white">EventFlow</h2><p className="text-sm text-slate-400">Logged in as {session.username}</p></div></div>
        <nav className="mt-4 grid gap-2">{nav.map(item=><button key={item.id} onClick={()=>setRoute(item.id)} className={`rounded-2xl border px-4 py-3 text-left font-medium transition hover:-translate-y-0.5 ${route===item.id?"border-sky-300/30 bg-sky-300/15 text-sky-50":"border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"}`}>{item.label}</button>)}</nav>
        <div className="mt-4 space-y-2 border-t border-white/8 pt-4"><Button variant="secondary" onClick={handleLogout} className="w-full">Logout</Button></div>
      </aside>

      <main className="grid gap-4">
        <header className="glass animate-rise rounded-[30px] border border-sky-300/15 p-5 md:p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div><p className="text-xs uppercase tracking-[0.3em] text-sky-200/80">Modern event dashboard</p><h1 className="mt-2 text-3xl font-semibold text-white md:text-5xl">Manage events with speed and clarity</h1><p className="mt-3 max-w-3xl text-sm leading-7 text-slate-300 md:text-base">Use a single sidebar, modal editing, live validation, search and sort tools, and undo-safe deletion.</p></div>
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">{[{l:"Total",v:stats.total},{l:"Upcoming",v:stats.upcoming},{l:"Past",v:stats.past}].map(x=><div key={x.l} className="rounded-3xl border border-white/10 bg-white/5 px-4 py-3"><p className="text-xs uppercase tracking-[0.2em] text-slate-400">{x.l}</p><p className="mt-2 text-2xl font-semibold text-white">{x.v}</p></div>)}</div>
          </div>
        </header>

        {route==="dashboard"&&<section className="grid gap-4"><div className="grid gap-4 lg:grid-cols-[1.2fr_.8fr]"><div className="glass animate-rise rounded-[30px] border border-sky-300/15 p-5"><div className="flex items-center justify-between gap-3"><div><p className="text-xs uppercase tracking-[0.3em] text-sky-200/80">Overview</p><h2 className="mt-2 text-2xl font-semibold text-white">Dashboard</h2></div><Pill tone="slate">localStorage</Pill></div><div className="mt-5 grid gap-3 md:grid-cols-3"><div className="rounded-3xl border border-white/10 bg-white/5 p-4"><p className="text-sm text-slate-300">Fast validation</p><p className="mt-2 text-sm leading-6 text-slate-400">Every form validates in real time before save.</p></div><div className="rounded-3xl border border-white/10 bg-white/5 p-4"><p className="text-sm text-slate-300">Undo delete</p><p className="mt-2 text-sm leading-6 text-slate-400">Deleted events can be restored with one click.</p></div><div className="rounded-3xl border border-white/10 bg-white/5 p-4"><p className="text-sm text-slate-300">No prompts</p><p className="mt-2 text-sm leading-6 text-slate-400">All flows use forms, buttons, modals, and alerts.</p></div></div></div><div className="glass animate-rise rounded-[30px] border border-sky-300/15 p-5"><div className="flex items-center justify-between"><div><p className="text-xs uppercase tracking-[0.3em] text-sky-200/80">Notifications</p><h2 className="mt-2 text-2xl font-semibold text-white">Upcoming events</h2></div><Pill>{upcomingWindow.length}</Pill></div><div className="mt-4 space-y-3">{upcomingWindow.length?upcomingWindow.map(event=><div key={event.id} className="rounded-3xl border border-white/10 bg-white/5 p-4"><p className="font-medium text-white">{event.title}</p><p className="mt-1 text-sm text-slate-300">{formatStamp(event.timestamp)}</p><p className="mt-2 text-xs uppercase tracking-[0.18em] text-sky-200/80">ID {event.id}</p></div>):<div className="rounded-3xl border border-dashed border-white/12 bg-white/5 p-4 text-sm text-slate-400">No events due in the next 24 hours.</div>}</div></div></div></section>}

        {route==="add"&&<section className="glass animate-rise rounded-[30px] border border-sky-300/15 p-5 md:p-6"><div className="mb-5"><p className="text-xs uppercase tracking-[0.3em] text-sky-200/80">Add Event</p><h2 className="mt-2 text-2xl font-semibold text-white">Create a new event</h2><p className="mt-2 text-sm text-slate-400">Pick a date/time, enter the details, and save. Validation updates as you type.</p></div><EventForm draft={addDraft} setDraft={setAddDraft} errors={addSubmitted?addValidation.errors:{}} onSubmit={handleAdd} submitLabel="Add Event" loading={addLoading} markDirty={()=>setAddSubmitted(true)}/></section>}

        {route==="events"&&<section className="glass animate-rise rounded-[30px] border border-sky-300/15 p-5 md:p-6"><div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between"><div><p className="text-xs uppercase tracking-[0.3em] text-sky-200/80">View Events</p><h2 className="mt-2 text-2xl font-semibold text-white">All events</h2><p className="mt-2 text-sm text-slate-400">Search, filter, and sort without leaving the page.</p></div><div className="grid gap-3 md:grid-cols-3"><Input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search title, people, description..."/><select value={filter} onChange={e=>setFilter(e.target.value)} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-slate-100 outline-none"><option value="all">All</option><option value="upcoming">Upcoming</option><option value="past">Past</option></select><select value={sort} onChange={e=>setSort(e.target.value)} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-slate-100 outline-none"><option value="soonest">Soonest</option><option value="latest">Latest</option><option value="alpha">Title A-Z</option><option value="created">Recently created</option></select></div></div><div className="mt-5 grid gap-4">{visibleEvents.length?visibleEvents.map(event=>{const status=event.timestamp>=Date.now()?"Upcoming":"Past";const tone=event.timestamp>=Date.now()?"cyan":"rose";return <article key={event.id} className="glass animate-rise rounded-[28px] border border-white/10 p-5"><div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between"><div className="space-y-3"><div className="flex flex-wrap items-center gap-2"><Pill tone={tone}>{status}</Pill><Pill tone="slate">{event.id}</Pill></div><h3 className="text-xl font-semibold text-white">{event.title}</h3><p className="text-sm text-slate-300">{formatStamp(event.timestamp)}</p><p className="text-sm text-slate-400"><span className="text-slate-200">People:</span> {event.people}</p><p className="max-w-3xl text-sm leading-7 text-slate-400">{event.description}</p></div><div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={()=>openEdit(event)}>Edit</Button><Button variant="danger" onClick={()=>setDeleteTarget(event)}>Delete</Button></div></div></article>}):<div className="rounded-[28px] border border-dashed border-white/12 bg-white/5 p-6 text-sm text-slate-400">No events to view</div>}</div></section>}
      </main>
    </div>

    <Modal open={edit.open} title="Edit Event" onClose={()=>setEdit({open:false,eventId:null,draft:emptyDraft(),submitted:false,loading:false})}>
      <EventForm draft={edit.draft} setDraft={updateEditDraft} errors={edit.submitted?editValidation.errors:{}} onSubmit={handleEdit} submitLabel="Save Changes" loading={edit.loading} onCancel={()=>setEdit({open:false,eventId:null,draft:emptyDraft(),submitted:false,loading:false})} compact markDirty={()=>setEdit(prev=>({...prev,submitted:true}))}/>
    </Modal>

    <Modal open={Boolean(deleteTarget)} title="Confirm deletion" onClose={()=>setDeleteTarget(null)}>
      {deleteTarget?<div className="space-y-4"><p className="text-sm leading-7 text-slate-300">Delete <span className="font-semibold text-white">{deleteTarget.title}</span> scheduled for <span className="font-semibold text-white">{formatStamp(deleteTarget.timestamp)}</span>?</p><p className="text-sm text-slate-400">An undo toast will appear after deletion.</p><div className="flex flex-wrap gap-3"><Button variant="secondary" onClick={()=>setDeleteTarget(null)}>Cancel</Button><Button variant="danger" onClick={()=>handleDelete(deleteTarget)}>Yes, delete</Button></div></div>:null}
    </Modal>

    <Toast toast={toast} onClose={()=>setToast(null)} onAction={()=>{if(toast?.actionType==="navigate")setRoute("events");if(toast?.onAction)toast.onAction();setToast(null);}}/>
  </div>;
}

ReactDOM.createRoot(document.getElementById("root")).render(<App/>);
