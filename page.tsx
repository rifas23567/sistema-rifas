 "use client";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

type Draw = { id: string; country: string; label: string; draw_time: string; close_time: string; enabled: boolean };
type Entry = { id: string; participant_name: string; number_value: number; amount: number; created_at: string; seller_id: string | null };

const initialDraws = [
  ["Nicaragua","11:00 a. m.","10:55 a. m."],
  ["Nicaragua","3:00 p. m.","2:55 p. m."],
  ["Nicaragua","9:00 p. m.","8:55 p. m."],
  ["Costa Rica","1:00 p. m.","12:55 p. m."],
  ["Costa Rica","4:30 p. m.","4:25 p. m."],
  ["Costa Rica","7:00 p. m.","6:55 p. m."],
  ["Nicaragua","6:00 p. m.","5:55 p. m."]
];

function localTime() {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "America/Managua", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
}
function toMinutes(t: string) {
  const m = t.match(/(\d{1,2}):(\d{2})/);
  if (!m) return 0;
  let h = Number(m[1]); const min = Number(m[2]);
  if (t.toLowerCase().includes("p. m.") && h !== 12) h += 12;
  if (t.toLowerCase().includes("a. m.") && h === 12) h = 0;
  return h * 60 + min;
}
function isClosed(close: string) {
  const [h,m] = localTime().split(":").map(Number);
  const now = h*60+m;
  const target = toMinutes(close);
  return now >= target;
}

export default function Home() {
  const [draws,setDraws] = useState<Draw[]>([]);
  const [selected,setSelected] = useState("");
  const [name,setName] = useState("");
  const [sellerCode,setSellerCode] = useState("");
  const [amount,setAmount] = useState("1");
  const [entries,setEntries] = useState<Entry[]>([]);
  const [limits,setLimits] = useState<Record<number,number>>({});
  const [notice,setNotice] = useState("");
  const [admin,setAdmin] = useState(false);
  const [winner,setWinner] = useState("");
  const [winners,setWinners] = useState<any[]>([]);
  const [loading,setLoading] = useState(false);

  async function load() {
    const {data: d} = await supabase.from("draws").select("*").eq("enabled",true).order("sort_order");
    if (d?.length) setDraws(d);
    else setDraws(initialDraws.map((x,i)=>({id:String(i+1),country:x[0],label:x[1],draw_time:x[1],close_time:x[2],enabled:true,active_days:i===6?["saturday","sunday"]:["monday","tuesday","wednesday","thursday","friday","saturday","sunday"]} as Draw)));
    const {data: w} = await supabase.from("winners").select("*,draws(country,label)").order("created_at",{ascending:false}).limit(30);
    setWinners(w || []);
  }
  async function loadEntries(drawId:string) {
    const {data} = await supabase.from("entries").select("*").eq("draw_id",drawId).order("created_at",{ascending:false});
    setEntries(data || []);
    const {data: l} = await supabase.from("number_limits").select("number_value,max_amount").eq("draw_id",drawId);
    const map:Record<number,number> = {};
    (l || []).forEach((x:any)=>map[x.number_value]=Number(x.max_amount));
    setLimits(map);
  }
  useEffect(()=>{load()},[]);
  useEffect(()=>{if(selected) loadEntries(selected)},[selected]);

  const todayKey = new Intl.DateTimeFormat("en-US",{timeZone:"America/Managua",weekday:"long"}).format(new Date()).toLowerCase();
  const visibleDraws = draws.filter((d:any)=>!d.active_days || d.active_days.includes(todayKey));
  const current = draws.find(d=>d.id===selected);
  const closed = current ? isClosed(current.close_time) : false;
  const sold = useMemo(()=> {
    const m:Record<number,number>={};
    entries.forEach(e=>m[e.number_value]=(m[e.number_value]||0)+Number(e.amount));
    return m;
  },[entries]);
  const cap = (n:number)=>limits[n] ?? 150;
  const remaining = (n:number)=>Math.max(0,cap(n)-(sold[n]||0));

  async function register(n:number) {
    setNotice("");
    if(!name.trim()) return setNotice("Escribí tu nombre para continuar.");
    if(closed) return setNotice("Este sorteo ya cerró las inscripciones.");
    const value = Number(amount);
    if(!Number.isFinite(value)||value<=0) return setNotice("Ingresá un monto válido.");
    if(value>remaining(n)) return setNotice(`El máximo disponible para el número ${String(n).padStart(2,"0")} es C$${remaining(n)}.`);
    setLoading(true);
    const {error} = await supabase.from("entries").insert({
      draw_id:selected, participant_name:name.trim(), number_value:n,
      amount:value, seller_code:sellerCode.trim()||null
    });
    setLoading(false);
    if(error) setNotice("No se pudo registrar. Verificá que la base de datos esté configurada.");
    else {
      setNotice(`Registro recibido. Número ${String(n).padStart(2,"0")}.`);
      await loadEntries(selected);
      setName(""); setAmount("1");
    }
  }

  async function publishWinner() {
    if(!selected || !/^\d{1,2}$/.test(winner)) return setNotice("Elegí un sorteo e ingresá un número entre 00 y 99.");
    const n=Number(winner);
    if(n<0||n>99) return setNotice("El número ganador debe estar entre 00 y 99.");
    const match=entries.filter(e=>e.number_value===n);
    const {error}=await supabase.from("winners").insert({draw_id:selected,number_value:n,participant_entry_id:match[0]?.id || null});
    if(error) setNotice("No se pudo publicar. Revisá la configuración y permisos.");
    else {setNotice(match.length?`Resultado publicado. Hay ${match.length} registro(s) coincidente(s).`:"Resultado publicado: sin ganador registrado.");setWinner("");load();}
  }

  return <main className="wrap">
    <header><div><div className="eyebrow">PLATAFORMA DE REGISTRO</div><h1>Sistema de rifas</h1><p>Seleccioná un sorteo y registrá tu participación.</p></div><button className="secondary" onClick={()=>setAdmin(!admin)}>{admin?"Vista pública":"Administración"}</button></header>
    <section className="panel">
      <h2>Sorteos diarios</h2><div className="draws">{visibleDraws.map(d=><button key={d.id} className={`draw ${selected===d.id?"active":""}`} onClick={()=>setSelected(d.id)}><b>{d.country}</b><span>{d.label}</span><small>Cierre: {d.close_time}</small>{(d as any).active_days?.length===2&&<small>Solo sábados y domingos</small>}</button>)}</div>
      {current && <div className="selected"><div><b>{current.country} · {current.label}</b><span>{closed?"Inscripciones cerradas":"Inscripciones abiertas hasta 5 minutos antes"}</span></div><strong className={closed?"closed":"open"}>{closed?"CERRADO":"ABIERTO"}</strong></div>}
    </section>
    {!admin ? <section className="panel">
      <h2>Registrar participación</h2>
      {!selected ? <p className="muted">Primero seleccioná uno de los seis sorteos.</p> : <>
        <label>Tu nombre<input value={name} onChange={e=>setName(e.target.value)} placeholder="Nombre y apellido"/></label>
        <label>Código de vendedor (si aplica)<input value={sellerCode} onChange={e=>setSellerCode(e.target.value)} placeholder="Código proporcionado por el vendedor"/></label>
        <label>Monto para el número (C$)<input type="number" min="1" value={amount} onChange={e=>setAmount(e.target.value)}/></label>
        {closed ? <div className="alert">Este sorteo cerró. Podés consultar tu comprobante si ya te registraste.</div> :
        <div className="numbers">{Array.from({length:100},(_,n)=><button key={n} className="number" disabled={remaining(n)<=0} onClick={()=>register(n)} title={`Disponible: C$${remaining(n)}`}>{String(n).padStart(2,"0")}<small>{remaining(n)<=0?"Límite":"C$"+remaining(n)}</small></button>)}</div>}
        {notice && <div className="alert">{notice}</div>}
        <p className="muted">Cada número puede registrarse varias veces. El límite se acumula por número y por sorteo.</p>
      </>}
    </section> : <section className="panel">
      <h2>Panel de control</h2><p className="muted">Vista de demostración administrativa. La protección real de cuentas se configura en Supabase antes de publicar.</p>
      <label>Sorteo<select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Seleccionar sorteo</option>{visibleDraws.map(d=><option key={d.id} value={d.id}>{d.country} · {d.label}</option>)}</select></label>
      {selected && <>
        <h3>Registros de este sorteo ({entries.length})</h3>
        <div className="tablewrap"><table><thead><tr><th>Participante</th><th>Número</th><th>Monto</th><th>Vendedor</th></tr></thead><tbody>{entries.map(e=><tr key={e.id}><td>{e.participant_name}</td><td>{String(e.number_value).padStart(2,"0")}</td><td>C${e.amount}</td><td>{e.seller_code||"—"}</td></tr>)}</tbody></table></div>
        <h3>Límites por número</h3><p className="muted">Por defecto C$150 por número. Los límites editables por administrador se gestionan en la base de datos en esta primera entrega.</p>
        <label>Número ganador (00–99)<input value={winner} onChange={e=>setWinner(e.target.value)} placeholder="Ej. 25"/></label>
        <button onClick={publishWinner}>Publicar ganador</button>
      </>}
      <h3>Historial de resultados</h3>{winners.map((w:any)=><div className="history" key={w.id}>{w.draws?.country} · {w.draws?.label}: <b>{String(w.number_value).padStart(2,"0")}</b></div>)}
    </section>}
    <footer>Todos los horarios se interpretan en hora de Nicaragua y Costa Rica (UTC−6).</footer>
  </main>;
}
