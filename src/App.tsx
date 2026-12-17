
import {useEffect,useMemo,useState} from 'react';
import {supabase} from './supabase';
import {LayoutDashboard,Users,HandCoins,Wallet,UsersRound,CalendarDays,BarChart3,LogOut,Plus,RefreshCw,Search,Menu,X,Trash2,Eye,Printer} from 'lucide-react';

type Mod='Inicio'|'Clientes'|'Préstamos'|'Pagos'|'Juntas'|'Panderos'|'Caja y capital'|'Reportes';

const menus:{name:Mod;icon:any;table?:string;desc:string}[]=[
{name:'Inicio',icon:LayoutDashboard,desc:'Resumen general del negocio'},
{name:'Clientes',icon:Users,table:'clients',desc:'Registro y datos de clientes'},
{name:'Préstamos',icon:HandCoins,table:'loans',desc:'Préstamos, cronogramas y saldos'},
{name:'Pagos',icon:CalendarDays,table:'payments',desc:'Abonos recibidos'},
{name:'Juntas',icon:UsersRound,table:'juntas',desc:'Grupos, aportes y entregas'},
{name:'Panderos',icon:CalendarDays,table:'panderos',desc:'Control de panderos'},
{name:'Caja y capital',icon:Wallet,table:'cash_movements',desc:'Ingresos, egresos y capital'},
{name:'Reportes',icon:BarChart3,desc:'Indicadores y saldos'}
];

const fields:Record<string,{key:string;label:string;type?:string;required?:boolean}[]> = {
clients:[
{key:'full_name',label:'Nombre completo',required:true},
{key:'phone',label:'Celular'},
{key:'dni',label:'DNI'},
{key:'address',label:'Dirección'},
{key:'notes',label:'Notas'}
],
payments:[
{key:'loan_id',label:'ID del préstamo',required:true},
{key:'amount',label:'Importe',type:'number',required:true},
{key:'paid_at',label:'Fecha de pago',type:'date'},
{key:'method',label:'Medio (BIM/efectivo/otro)'},
{key:'notes',label:'Observación'},
{key:'receipt_code',label:'Comprobante'},
{key:'balance_after',label:'Saldo después'}
],
juntas:[
{key:'name',label:'Nombre de la junta',required:true},
{key:'contribution_amount',label:'Aporte por turno',type:'number',required:true},
{key:'participant_count',label:'Número de participantes',type:'number'},
{key:'start_date',label:'Fecha de inicio',type:'date'},
{key:'status',label:'Estado',required:true}
],
panderos:[
{key:'name',label:'Nombre del pandero',required:true},
{key:'contribution_amount',label:'Aporte',type:'number',required:true},
{key:'prize_amount',label:'Premio',type:'number',required:true},
{key:'frequency',label:'Frecuencia'},
{key:'status',label:'Estado'}
],
cash_movements:[
{key:'movement_type',label:'Tipo (income/expense/capital)',required:true},
{key:'category',label:'Categoría'},
{key:'description',label:'Descripción',required:true},
{key:'amount',label:'Importe',type:'number',required:true},
{key:'movement_date',label:'Fecha',type:'date'},
{key:'account',label:'Cuenta (BIM/efectivo/otro)'}
]
};

const money=(v:any)=>'S/ '+Number(v||0).toLocaleString('es-PE',{minimumFractionDigits:2,maximumFractionDigits:2});
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Lima'});
const formatDate=(value:any)=>{
 if(!value)return '—';
 const raw=String(value).slice(0,10);
 const parts=raw.split('-');
 return parts.length===3?`${parts[2]}/${parts[1]}/${parts[0]}`:String(value);
};
const statusLabel=(value:any)=>{
 const status=String(value||'').toLowerCase();
 const labels:Record<string,string>={
  active:'Activo',overdue:'Vencido',paid:'Pagado',pending:'Pendiente',
  cancelled:'Cancelado',canceled:'Cancelado',completed:'Completado',
  posted:'Registrado',void:'Anulado'
 };
 return labels[status]||value||'—';
};

function App(){
 const [session,setSession]=useState<any>(null);
 const [profile,setProfile]=useState<any>(null);
 const [mod,setMod]=useState<Mod>('Inicio');
 const [rows,setRows]=useState<any[]>([]);
 const [loading,setLoading]=useState(false);
 const [query,setQuery]=useState('');
 const [modal,setModal]=useState(false);
 const [form,setForm]=useState<any>({});
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState('');
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [mobile,setMobile]=useState(false);
 const [loanDetail,setLoanDetail]=useState<any>(null);
 const [installments,setInstallments]=useState<any[]>([]);
 const [payModal,setPayModal]=useState<any>(null);
 const [payAmount,setPayAmount]=useState('');
 const [payDate,setPayDate]=useState(today());
 const [payMethod,setPayMethod]=useState('BIM');
 const [installmentAlerts,setInstallmentAlerts]=useState<any[]>([]);
 const [loadingAlerts,setLoadingAlerts]=useState(false);
 const [dashboardStats,setDashboardStats]=useState({clients:0,activeLoans:0});
 const [loadingDashboard,setLoadingDashboard]=useState(false);

 useEffect(()=>{
  if(!supabase)return;
  supabase.auth.getSession().then(({data})=>setSession(data.session));
  const {data}=supabase.auth.onAuthStateChange((_e,s)=>setSession(s));
  return()=>data.subscription.unsubscribe();
 },[]);

 useEffect(()=>{
  if(session&&supabase){
   supabase.from('profiles').select('*').eq('id',session.user.id).maybeSingle().then(({data})=>setProfile(data));
  }
 },[session]);

 const menu=menus.find(m=>m.name===mod)!;

 async function load(){
  if(!supabase||!menu.table)return;
  setLoading(true);
  let q=menu.table==='payments'
   ? supabase.from('payments').select('*, loans(code, client_id, clients(full_name))').order('paid_at',{ascending:false}).limit(300)
   : menu.table==='loans'
    ? supabase.from('loans').select('*, clients(full_name)').order('created_at',{ascending:false}).limit(300)
    : supabase.from(menu.table).select('*').order('created_at',{ascending:false}).limit(300);
  const {data,error}=await q;
  if(error)setNotice(error.message);
  else setRows(data||[]);
  setLoading(false);
 }

 useEffect(()=>{load()},[mod,session]);

 useEffect(()=>{
  async function loadDashboard(){
   if(!supabase||!session){setDashboardStats({clients:0,activeLoans:0});return;}
   setLoadingDashboard(true);
   const [clientsResult,loansResult]=await Promise.all([
    supabase.from('clients').select('id',{count:'exact',head:true}),
    supabase.from('loans').select('id',{count:'exact',head:true}).gt('balance_due',0)
   ]);
   if(clientsResult.error||loansResult.error){
    setNotice('No se pudieron actualizar los indicadores: '+(clientsResult.error?.message||loansResult.error?.message));
   }else{
    setDashboardStats({clients:clientsResult.count||0,activeLoans:loansResult.count||0});
   }
   setLoadingDashboard(false);
  }
  loadDashboard();
 },[session,mod]);

 useEffect(()=>{
  async function loadAlerts(){
   if(!supabase||!session){setInstallmentAlerts([]);return;}
   setLoadingAlerts(true);
   const {data,error}=await supabase.from('installments').select('id, installment_number, due_date, amount_due, amount_paid, status, loans(code, client_id, clients(full_name))').neq('status','paid').order('due_date',{ascending:true}).limit(500);
   if(error){setNotice('No se pudieron cargar las alertas de cuotas: '+error.message);setInstallmentAlerts([]);}
   else{
    const todayDate=today();
    const limitDate=new Date(todayDate+'T12:00:00');limitDate.setDate(limitDate.getDate()+7);
    const limit=limitDate.toLocaleDateString('en-CA',{timeZone:'America/Lima'});
    const pending=(data||[]).filter((item:any)=>Number(item.amount_due||0)-Number(item.amount_paid||0)>0 && item.due_date<=limit).map((item:any)=>{
     const loan=Array.isArray(item.loans)?item.loans[0]:item.loans;
     const client=Array.isArray(loan?.clients)?loan.clients[0]:loan?.clients;
     return {...item, loanCode:loan?.code||'Sin código asignado', clientName:client?.full_name||'Cliente no disponible', remaining:Number(item.amount_due||0)-Number(item.amount_paid||0), overdue:item.due_date<todayDate};
    });
    setInstallmentAlerts(pending);
   }
   setLoadingAlerts(false);
  }
  loadAlerts();
 },[session,mod]);

 async function login(e:any){
  e.preventDefault();
  if(!supabase)return;
  const {error}=await supabase.auth.signInWithPassword({email,password});
  if(error)setNotice(error.message);
 }

 async function saveGeneric(e:any){
  e.preventDefault();
  if(!supabase||!menu.table)return;
  setBusy(true);
  const payload={...form};
  Object.keys(payload).forEach(k=>{
   if(payload[k]===''||payload[k]===undefined)delete payload[k];
   else if(['amount','contribution_amount','participant_count','prize_amount'].includes(k))payload[k]=Number(payload[k]);
  });
  const {error}=await supabase.from(menu.table).insert(payload);
  setBusy(false);
  if(error)setNotice(error.message);
  else{
   setNotice('Registro guardado correctamente.');
   setModal(false);
   setForm({});
   load();
  }
 }

 const filtered=useMemo(
  ()=>rows.filter(r=>JSON.stringify(r).toLowerCase().includes(query.toLowerCase())),
  [rows,query]
 );

 const isAdmin=profile?.role==='admin';

 const preview=useMemo(()=>{
  const p=Number(form.principal||0);
  const rate=Number(form.interest_rate??20);
  const total=p*(1+rate/100);
  const count=Math.max(1,Number(form.installment_count||1));
  return {total,quota:total/count,interest:total-p};
 },[form]);

 async function createLoan(e:any){
  e.preventDefault();
  if(!supabase)return;
  setBusy(true);
  const args={
   p_client_id:form.client_id,
   p_code:form.code||null,
   p_principal:Number(form.principal),
   p_interest_rate:Number(form.interest_rate??20),
   p_installment_count:Number(form.installment_count),
   p_frequency:form.frequency,
   p_start_date:form.start_date,
   p_notes:form.notes||null
  };
  const {error}=await supabase.rpc('create_loan_with_schedule',args);
  setBusy(false);
  if(error)setNotice('No se pudo crear el préstamo: '+error.message);
  else{
   setNotice('Préstamo y cronograma creados correctamente.');
   setModal(false);
   setForm({});
   load();
  }
 }

 async function openLoan(loan:any){
  setLoanDetail(loan);
  const {data,error}=await supabase!.from('installments').select('*').eq('loan_id',loan.id).order('installment_number');
  if(error)setNotice(error.message);
  else setInstallments(data||[]);
 }

 async function recordPayment(e:any){
  e.preventDefault();
  if(!supabase||!payModal)return;
  setBusy(true);
  const {error}=await supabase.rpc('register_loan_payment',{
   p_loan_id:payModal.id,
   p_amount:Number(payAmount),
   p_paid_at:payDate,
   p_method:payMethod
  });
  setBusy(false);
  if(error)setNotice('No se pudo registrar el pago: '+error.message);
  else{
   setNotice('Pago registrado y saldo actualizado.');
   setPayModal(null);
   setPayAmount('');
   load();
   if(loanDetail?.id===payModal.id)openLoan(payModal);
  }
 }

 function printReceipt(payment:any){
  const loan=payment.loans||{};
  const client=Array.isArray(loan.clients)?loan.clients[0]:loan.clients;
  const escapeHtml=(value:any)=>String(value??'—').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]!));
  const receipt=payment.receipt_code||'COMPROBANTE HISTÓRICO';
  const popup=window.open('','_blank','width=720,height=760');
  if(!popup){setNotice('Permite las ventanas emergentes para imprimir el comprobante.');return;}
  popup.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${escapeHtml(receipt)}</title><style>body{font-family:Arial,sans-serif;color:#17251f;padding:36px;max-width:680px;margin:auto}.brand{color:#08734f;font-size:24px;font-weight:800}.gold{color:#b18a35}.line{border-top:1px solid #ddd;margin:20px 0}.row{display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid #eee}.total{font-size:22px;font-weight:bold}.muted{color:#66736d;font-size:12px;margin-top:28px} .signatures{display:flex;gap:48px;margin-top:72px;justify-content:space-between}.signature{width:46%;border-top:1px solid #65736c;text-align:center;padding-top:9px;font-size:12px;color:#53615b;min-height:28px}@media print{button{display:none}}</style></head><body><div class="brand">JMF <span class="gold">CAPITAL</span></div><p>Soluciones rápidas, decisiones responsables.</p><div class="line"></div><h2>Comprobante de pago</h2><div class="row"><b>N.º</b><span>${escapeHtml(receipt)}</span></div><div class="row"><b>Cliente</b><span>${escapeHtml(client?.full_name||'Cliente no disponible')}</span></div><div class="row"><b>Préstamo</b><span>${escapeHtml(loan.code||payment.loan_id)}</span></div><div class="row"><b>Fecha</b><span>${escapeHtml(formatDate(payment.paid_at))}</span></div><div class="row"><b>Medio</b><span>${escapeHtml(payment.method||'—')}</span></div><div class="row total"><b>Importe recibido</b><span>${escapeHtml(money(payment.amount))}</span></div><div class="row"><b>Saldo después del pago</b><span>${payment.balance_after==null?'No disponible para registros anteriores':escapeHtml(money(payment.balance_after))}</span></div><p class="muted">Conserve este comprobante como constancia del pago registrado en JMF CAPITAL.</p><div class="signatures"><div class="signature"><span>Firma del cliente</span></div><div class="signature"><span>JMF CAPITAL · Firma y sello</span></div></div><button onclick="window.print()">Imprimir / Guardar PDF</button><script>window.onload=()=>window.print()</script></body></html>`);
  popup.document.close();
 }

 async function changeClientStatus(client:any){
  if(!supabase||!isAdmin)return;
  const nextStatus=client.status==='closed'?'active':'closed';
  const action=nextStatus==='closed'?'desactivar':'reactivar';
  const message=nextStatus==='closed'
   ? `¿Desactivar a ${client.full_name}? Se conservarán sus préstamos y pagos.`
   : `¿Reactivar a ${client.full_name}?`;
  if(!confirm(message))return;
  setBusy(true);
  const {error}=await supabase.from('clients').update({status:nextStatus,updated_at:new Date().toISOString()}).eq('id',client.id);
  setBusy(false);
  if(error)setNotice(`No se pudo ${action} el cliente: ${error.message}`);
  else setNotice(`Cliente ${nextStatus==='closed'?'desactivado':'reactivado'} correctamente. Su historial se conservó.`);
  load();
 }

 if(!supabase)return <div className="setup">Falta configurar Supabase en el archivo .env.</div>;

 if(!session)return (
  <div className="login">
   <form onSubmit={login}>
    <div className="brand">JMF <b>CAPITAL</b></div>
    <p>Soluciones rápidas, decisiones responsables.</p>
    <h2>Iniciar sesión</h2>
    <label>Correo electrónico
     <input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/>
    </label>
    <label>Contraseña
     <input type="password" required value={password} onChange={e=>setPassword(e.target.value)}/>
    </label>
    <button className="primary">Ingresar</button>
    {notice&&<p>{notice}</p>}
   </form>
  </div>
 );

 return (
  <div className="app">
   <aside className={mobile?'show':''}>
    <div className="brand">JMF <b>CAPITAL</b></div>
    <small>Soluciones rápidas, decisiones responsables.</small>
    <nav>
     {menus.map(m=>(
      <button key={m.name} className={mod===m.name?'active':''} onClick={()=>{
       setMod(m.name);
       setMobile(false);
       setLoanDetail(null);
      }}>
       <m.icon size={18}/>{m.name}
      </button>
     ))}
    </nav>
    <div className="user">
     <b>{profile?.full_name||session.user.email}</b>
     <span>{profile?.role||'Usuario'}</span>
     <button onClick={()=>supabase!.auth.signOut()}>
      <LogOut size={16}/> Cerrar sesión
     </button>
    </div>
   </aside>

   <main>
    <header>
     <button className="hamb" onClick={()=>setMobile(!mobile)}><Menu/></button>
     <div><h1>{mod}</h1><p>{menu.desc}</p></div>
     <div className="header-actions">
      <span className="pill">PEN · America/Lima</span>
      <button onClick={load} className="iconbtn"><RefreshCw size={17}/></button>
     </div>
    </header>

    {notice&&(
     <div className="noticebar">
      {notice}
      <button onClick={()=>setNotice('')}><X size={15}/></button>
     </div>
    )}

    {mod==='Inicio'?(
     <>
      <section className="welcome">
       <div>
        <span>JMF CAPITAL</span>
        <h2>Control financiero en un solo lugar.</h2>
        <p>Administra clientes, préstamos, juntas y movimientos.</p>
       </div>
       <Wallet size={58}/>
      </section>
      <div className="cards">
       <article>
        <span>Clientes registrados</span>
        <strong>{loadingDashboard?'...':dashboardStats.clients}</strong>
        <small>Clientes guardados en Supabase</small>
       </article>
       <article>
        <span>Préstamos activos</span>
        <strong>{loadingDashboard?'...':dashboardStats.activeLoans}</strong>
        <small>Préstamos con saldo pendiente</small>
       </article>
       <article>
        <span>Saldo de caja</span>
        <strong>Por conciliar</strong>
        <small>Se mostrará cuando validemos los movimientos y saldos iniciales</small>
       </article>
      </div>
      <section className="panel">
       <div className="toolbar"><div><h3>Alertas de cuotas</h3><span>Vencidas y próximas a vencer (7 días)</span></div><button className="secondary" onClick={()=>setMod('Préstamos')}>Ver préstamos</button></div>
       {loadingAlerts?<p>Cargando alertas...</p>:installmentAlerts.length===0?<p className="empty">No hay cuotas vencidas ni próximas a vencer.</p>:<div className="tablewrap"><table><thead><tr><th>Estado</th><th>Cliente</th><th>Préstamo</th><th>Cuota</th><th>Vencimiento</th><th>Saldo de cuota</th></tr></thead><tbody>{installmentAlerts.map((a:any)=><tr key={a.id}><td>{a.overdue?'VENCIDA':'PRÓXIMA'}</td><td>{a.clientName}</td><td>{a.loanCode}</td><td>{a.installment_number}</td><td>{formatDate(a.due_date)}</td><td>{money(a.remaining)}</td></tr>)}</tbody></table></div>}
      </section>
     </>
    ):mod==='Reportes'?(
     <section className="panel">
      <h2>Reportes</h2>
      <p>Indicadores en desarrollo.</p>
     </section>
    ):mod==='Préstamos'?(
     <section className="panel">
      {loanDetail?(
       <>
        <div className="toolbar">
         <div>
          <h2>Préstamo {loanDetail.code||''}</h2>
          <span>Detalle y cronograma de cuotas</span>
         </div>
         <div className="tools">
          <button className="secondary" onClick={()=>setLoanDetail(null)}>Volver</button>
          <button className="primary" onClick={()=>{setPayModal(loanDetail);setPayAmount('')}}>
           <Plus size={16}/> Registrar pago
          </button>
         </div>
        </div>
        <div className="cards">
         <article><span>Capital</span><strong>{money(loanDetail.principal)}</strong></article>
         <article><span>Total acordado</span><strong>{money(loanDetail.total_amount)}</strong></article>
         <article><span>Saldo pendiente</span><strong>{money(loanDetail.balance_due)}</strong></article>
        </div>
        <div className="tablewrap">
         <table>
          <thead><tr><th>Cuota</th><th>Vencimiento</th><th>Importe</th><th>Pagado</th><th>Estado</th></tr></thead>
          <tbody>
           {installments.map(i=>(
            <tr>
             <td>{i.installment_number}</td>
             <td>{formatDate(i.due_date)}</td>
             <td>{money(i.amount_due)}</td>
             <td>{money(i.amount_paid)}</td>
             <td>{statusLabel(i.status)}</td>
            </tr>
           ))}
          </tbody>
         </table>
        </div>
       </>
      ):(
       <>
        <div className="toolbar">
         <div><h2>Préstamos</h2><span>{rows.length} registros</span></div>
         <div className="tools">
          <div className="search">
           <Search size={16}/>
           <input placeholder="Buscar..." value={query} onChange={e=>setQuery(e.target.value)}/>
          </div>
          <button className="secondary" onClick={load}><RefreshCw size={16}/></button>
          {isAdmin&&(
           <button className="primary" onClick={async()=>{
            const {data}=await supabase!.from('clients').select('id,full_name').order('full_name');
            setForm({clients:data||[],interest_rate:20,frequency:'weekly',installment_count:4,start_date:today()});
            setModal(true);
           }}>
            <Plus size={17}/> Nuevo préstamo
           </button>
          )}
         </div>
        </div>
        <div className="tablewrap">
         <table>
          <thead>
           <tr>
            <th>Código</th><th>Cliente</th><th>Capital</th><th>Total</th><th>Cuota</th><th>Saldo</th><th>Estado</th><th>Acciones</th>
           </tr>
          </thead>
          <tbody>
           {filtered.map(r=>(
            <tr>
             <td>{r.code||'—'}</td>
             <td>{(Array.isArray(r.clients)?r.clients[0]:r.clients)?.full_name||r.client_name||'Cliente no disponible'}</td>
             <td>{money(r.principal)}</td>
             <td>{money(r.total_amount)}</td>
             <td>{money(r.installment_amount)}</td>
             <td>{money(r.balance_due)}</td>
             <td>{statusLabel(r.status)}</td>
             <td><button className="secondary" onClick={()=>openLoan(r)}><Eye size={15}/> Ver</button></td>
            </tr>
           ))}
          </tbody>
         </table>
         {!filtered.length&&<div className="empty">No hay préstamos registrados.</div>}
        </div>
       </>
      )}
     </section>
    ):mod==='Pagos'?(
     <section className="panel">
      <div className="toolbar">
       <div><h2>Historial de pagos</h2><span>{filtered.length} registros</span></div>
       <div className="tools"><div className="search"><Search size={16}/><input placeholder="Buscar por cliente, código o comprobante..." value={query} onChange={e=>setQuery(e.target.value)}/></div><button className="secondary" onClick={load}><RefreshCw size={16}/></button></div>
      </div>
      <div className="tablewrap"><table><thead><tr><th>Comprobante</th><th>Fecha</th><th>Cliente</th><th>Préstamo</th><th>Importe</th><th>Medio</th><th>Saldo después</th><th>Acción</th></tr></thead><tbody>
       {filtered.map((p:any)=>(<tr key={p.id}><td>{p.receipt_code||'Histórico'}</td><td>{formatDate(p.paid_at)}</td><td>{(Array.isArray(p.loans?.clients)?p.loans.clients[0]:p.loans?.clients)?.full_name||'—'}</td><td>{p.loans?.code||'Sin código asignado'}</td><td>{money(p.amount)}</td><td>{p.method||'—'}</td><td>{p.balance_after==null?'—':money(p.balance_after)}</td><td><button className="secondary" onClick={()=>printReceipt(p)}><Printer size={15}/> Imprimir</button></td></tr>))}
      </tbody></table>{!filtered.length&&<div className="empty">No hay pagos registrados.</div>}</div>
     </section>
    ):(
     <section className="panel">
      <div className="toolbar">
       <div><h2>{mod}</h2><span>{rows.length} registros cargados</span></div>
       <div className="tools">
        <div className="search">
         <Search size={16}/>
         <input placeholder="Buscar..." value={query} onChange={e=>setQuery(e.target.value)}/>
        </div>
        <button className="secondary" onClick={load}><RefreshCw size={16}/></button>
        {isAdmin&&<button className="primary" onClick={()=>{setForm({});setModal(true)}}><Plus size={17}/> Nuevo</button>}
       </div>
      </div>
      <div className="tablewrap">
       <table>
        <thead>
         <tr>{(fields[menu.table!]||[]).map(f=><th key={f.key}>{f.label}</th>)}{mod==='Clientes'&&<th>Estado</th>}<th>Acciones</th></tr>
        </thead>
        <tbody>
         {filtered.map(r=>(
          <tr key={r.id}>
           {(fields[menu.table!]||[]).map(f=><td key={f.key}>{r[f.key]??'—'}</td>)}
           {mod==='Clientes'&&<td><span style={{display:'inline-block',padding:'5px 10px',borderRadius:20,background:r.status==='closed'?'#f1f2f3':'#e8f5ee',color:r.status==='closed'?'#667085':'#08744f',fontSize:12,fontWeight:700}}>{r.status==='closed'?'Inactivo':r.status==='cancelled'?'Cancelado':'Activo'}</span></td>}
           <td>{mod==='Clientes'?(
             isAdmin&&<button className="secondary" disabled={busy} onClick={()=>changeClientStatus(r)}>{r.status==='closed'?'Reactivar':'Desactivar'}</button>
            ):(
             isAdmin&&<button className="delete" onClick={()=>setNotice('La eliminación directa está deshabilitada para proteger el historial financiero.')}><Trash2 size={15}/></button>
            )}</td>
          </tr>
         ))}
        </tbody>
       </table>
       {!filtered.length&&<div className="empty">No hay registros para mostrar.</div>}
      </div>
     </section>
    )}

    <footer>JMF CAPITAL · Administración financiera · 2026</footer>
   </main>

   {modal&&mod==='Préstamos'&&(
    <div className="overlay">
     <form className="modal" onSubmit={createLoan}>
      <div className="modalhead">
       <h2>Nuevo préstamo</h2>
       <button type="button" onClick={()=>setModal(false)}><X/></button>
      </div>
      <div className="formgrid">
       <label>Cliente
        <select required value={form.client_id||''} onChange={e=>setForm({...form,client_id:e.target.value})}>
         <option value="">Selecciona un cliente</option>
         {(form.clients||[]).map((c:any)=><option value={c.id}>{c.full_name}</option>)}
        </select>
       </label>
       <label>Código
        <input value={form.code||''} onChange={e=>setForm({...form,code:e.target.value})} placeholder="Ej. JMF-009"/>
       </label>
       <label>Capital (S/)
        <input type="number" min="0.01" step="0.01" required value={form.principal||''} onChange={e=>setForm({...form,principal:e.target.value})}/>
       </label>
       <label>Interés (%)
        <input type="number" min="0" step="0.01" required value={form.interest_rate??20} onChange={e=>setForm({...form,interest_rate:e.target.value})}/>
       </label>
       <label>Número de cuotas
        <input type="number" min="1" max="120" required value={form.installment_count||4} onChange={e=>setForm({...form,installment_count:e.target.value})}/>
       </label>
       <label>Frecuencia
        <select value={form.frequency||'weekly'} onChange={e=>setForm({...form,frequency:e.target.value})}>
         <option value="daily">Diaria</option>
         <option value="weekly">Semanal</option>
         <option value="biweekly">Quincenal</option>
         <option value="monthly">Mensual</option>
        </select>
       </label>
       <label>Fecha de inicio
        <input type="date" required value={form.start_date||today()} onChange={e=>setForm({...form,start_date:e.target.value})}/>
       </label>
       <label>Observaciones
        <input value={form.notes||''} onChange={e=>setForm({...form,notes:e.target.value})}/>
       </label>
      </div>
      <div className="preview">
       <b>Resumen calculado</b>
       <p>Interés: {money(preview.interest)} · Total: {money(preview.total)} · Cuota aprox.: {money(preview.quota)}</p>
       <small>La primera cuota vencerá según la frecuencia seleccionada, después de la fecha de inicio.</small>
      </div>
      <div className="modalfoot">
       <button type="button" className="secondary" onClick={()=>setModal(false)}>Cancelar</button>
       <button className="primary" disabled={busy||!form.client_id||!Number(form.principal)}>
        {busy?'Creando...':'Crear préstamo y cronograma'}
       </button>
      </div>
     </form>
    </div>
   )}

{modal && mod !== 'Préstamos' && (
  <div className="overlay">
    <form className="modal" onSubmit={saveGeneric}>
      <div className="modalhead">
        <h2>Nuevo registro: {mod}</h2>
        <button type="button" onClick={() => setModal(false)}>
          <X />
        </button>
      </div>

      <div className="formgrid">
        {(fields[menu.table!] || []).map((f) => (
          <label key={f.key}>
            {f.label}
            <input
              type={f.type || 'text'}
              required={f.required}
              value={form[f.key] || ''}
              onChange={(e) =>
                setForm({ ...form, [f.key]: e.target.value })
              }
            />
          </label>
        ))}
      </div>

      <div className="modalfoot">
        <button
          type="button"
          className="secondary"
          onClick={() => setModal(false)}
        >
          Cancelar
        </button>

        <button className="primary" disabled={busy}>
          {busy ? 'Guardando...' : 'Guardar registro'}
        </button>
      </div>
    </form>
  </div>
)}

   {payModal&&(
    <div className="overlay">
     <form className="modal" onSubmit={recordPayment}>
      <div className="modalhead">
       <h2>Registrar pago</h2>
       <button type="button" onClick={()=>setPayModal(null)}><X/></button>
      </div>
      <div style={{background:'#f1f6f2',borderRadius:12,padding:'14px 16px',margin:'18px 0 20px'}}>
       <span style={{display:'block',fontSize:13,color:'#68766f',marginBottom:4}}>Saldo actual del préstamo</span>
       <strong style={{fontSize:24,color:'#075b43'}}>{money(payModal.balance_due)}</strong>
       <span style={{display:'block',fontSize:12,color:'#68766f',marginTop:4}}>Préstamo {payModal.code||'—'}</span>
      </div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(210px,1fr))',gap:16,margin:'12px 0 22px'}}>
       <label style={{display:'flex',flexDirection:'column',gap:8,fontWeight:600}}>Importe recibido (S/)
        <input style={{width:'100%',boxSizing:'border-box',padding:12,border:'1px solid #d7e0da',borderRadius:9,fontSize:16}} type="number" min="0.01" max={payModal.balance_due} step="0.01" required value={payAmount} onChange={e=>setPayAmount(e.target.value)} placeholder="Ej. 150.00"/>
       </label>
       <label style={{display:'flex',flexDirection:'column',gap:8,fontWeight:600}}>Fecha de pago
        <input style={{width:'100%',boxSizing:'border-box',padding:12,border:'1px solid #d7e0da',borderRadius:9,fontSize:16}} type="date" required value={payDate} onChange={e=>setPayDate(e.target.value)}/>
       </label>
       <label style={{display:'flex',flexDirection:'column',gap:8,fontWeight:600}}>Medio de pago
        <select style={{width:'100%',boxSizing:'border-box',padding:12,border:'1px solid #d7e0da',borderRadius:9,fontSize:16,background:'#fff'}} value={payMethod} onChange={e=>setPayMethod(e.target.value)}>
         <option>BIM</option><option>Efectivo</option><option>Otro</option>
        </select>
       </label>
      </div>
      <div className="modalfoot">
       <button type="button" className="secondary" onClick={()=>setPayModal(null)}>Cancelar</button>
       <button className="primary" disabled={busy}>{busy?'Guardando...':'Guardar pago'}</button>
      </div>
     </form>
    </div>
   )}
  </div>
 );
}

export default App;
