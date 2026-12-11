/*
  Factory Intrusion Detection System — Frontend demo
  Built with plain HTML, CSS and JavaScript. No backend or external library is required.
  Camera footage, accounts and incidents are demonstration data only.
*/
const STORAGE_KEY = 'factoryGuardDemo_v1';
const VIDEO_1 = 'assets/videos/camera-01.mp4';
const VIDEO_2 = 'assets/videos/camera-02.mp4';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const escapeHTML = (value = '') => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const ago = minutes => new Date(Date.now() - minutes * 60000).toISOString();
const makeId = prefix => `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;

const defaultData = () => ({
  cameras: [
    {id:'CAM-01',name:'North Storage',location:'North Wing · Storage Hall',status:'Online',video:VIDEO_1},
    {id:'CAM-02',name:'Loading Bay',location:'East Wing · Loading Area',status:'Online',video:VIDEO_2},
    {id:'CAM-03',name:'Assembly Line',location:'Central Floor · Line A',status:'Online',video:VIDEO_1},
    {id:'CAM-04',name:'Chemical Store',location:'West Wing · Chemical Room',status:'Offline',video:VIDEO_2}
  ],
  zones: [
    {id:'ZONE-01',name:'North Storage Restricted Area',cameraId:'CAM-01',level:'High',description:'Authorized staff only.'},
    {id:'ZONE-02',name:'Loading Bay Safety Boundary',cameraId:'CAM-02',level:'Medium',description:'Restricted during active loading.'},
    {id:'ZONE-03',name:'Chemical Store',cameraId:'CAM-04',level:'High',description:'Access requires supervisor approval.'}
  ],
  users: [
    {id:'USR-001',name:'Omar Hassan',email:'security@factory.demo',password:'Demo123',role:'Security Officer',active:true},
    {id:'USR-002',name:'Nour Ahmed',email:'admin@factory.demo',password:'Demo123',role:'System Administrator',active:true},
    {id:'USR-003',name:'Mariam Adel',email:'manager@factory.demo',password:'Demo123',role:'Factory Manager',active:true}
  ],
  incidents: [
    {id:'INC-1042',cameraId:'CAM-01',zoneId:'ZONE-01',type:'Restricted-area entry',severity:'High',status:'New',description:'A person was detected inside the North Storage restricted area. Security review is required.',createdAt:ago(24),evidence:VIDEO_1},
    {id:'INC-1041',cameraId:'CAM-02',zoneId:'ZONE-02',type:'Restricted-area entry',severity:'Medium',status:'Under Review',description:'A person crossed the loading bay safety boundary during a restricted period.',createdAt:ago(95),evidence:VIDEO_2},
    {id:'INC-1040',cameraId:'CAM-01',zoneId:'ZONE-01',type:'Restricted-area entry',severity:'High',status:'Acknowledged',description:'An entry event was flagged for officer acknowledgement and follow-up.',createdAt:ago(260),evidence:VIDEO_1},
    {id:'INC-1039',cameraId:'CAM-03',zoneId:'ZONE-01',type:'Restricted-area entry',severity:'Low',status:'Resolved',description:'A test event was reviewed and marked as resolved by the security team.',createdAt:ago(1320),evidence:VIDEO_1}
  ],
  systemEvents: [
    {id:'EVT-01',message:'All monitoring services are responding.',time:ago(18),kind:'success'},
    {id:'EVT-02',message:'CAM-04 reported an offline connection.',time:ago(42),kind:'warning'},
    {id:'EVT-03',message:'INC-1041 was moved to Under Review.',time:ago(95),kind:'info'}
  ]
});

function loadData(){
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return defaultData();
    const parsed = JSON.parse(saved);
    const fresh = defaultData();
    return {...fresh, ...parsed};
  } catch (error) {
    console.warn('Could not read saved demo data; starting with defaults.', error);
    return defaultData();
  }
}
let data = loadData();
let currentUser = null;
let currentPage = 'dashboard';
let selectedCameraId = data.cameras.find(c => c.status === 'Online')?.id || data.cameras[0]?.id;
let incidentFilter = 'All';
let incidentSearch = '';
let reportRange = '30';
let activeDemoDetection = null;

function saveData(){
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }
  catch (error) { showToast('Browser storage is unavailable. Changes may not persist.', 'error'); }
}
function roleKey(role){return role === 'System Administrator' ? 'ADMIN' : role === 'Factory Manager' ? 'MANAGER' : 'SECURITY';}
function initials(name){return (name || 'User').split(' ').map(part => part[0]).join('').slice(0,2).toUpperCase();}
function timeLabel(date){return new Date(date).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});}
function dateLabel(date){return new Date(date).toLocaleDateString([], {month:'short',day:'numeric',year:'numeric'});}
function dateTimeLabel(date){return `${dateLabel(date)} · ${timeLabel(date)}`;}
function relativeTime(date){
  const mins = Math.max(0, Math.round((Date.now()-new Date(date).getTime())/60000));
  if(mins < 1) return 'Just now'; if(mins < 60) return `${mins} min ago`;
  const hours=Math.floor(mins/60); if(hours<24) return `${hours} hr ago`;
  const days=Math.floor(hours/24); return `${days} day${days>1?'s':''} ago`;
}
function getCamera(id){return data.cameras.find(c=>c.id===id) || {id:'Unknown camera',name:'Unknown camera',location:'Location unavailable',status:'Offline',video:VIDEO_1};}
function getZone(id){return data.zones.find(z=>z.id===id) || {name:'Zone configuration unavailable'};}
function openApp(user){
  currentUser=user; currentPage='dashboard';
  $('#loginScreen').classList.add('hidden'); $('#appShell').classList.remove('hidden');
  $('#profileInitials').textContent=initials(user.name); $('#profileName').textContent=user.name;
  $('#profileRole').textContent=user.role.toUpperCase(); $('#topbarRole').textContent=user.role.toUpperCase();
  applyRoleNavigation(); updateDate(); renderPage('dashboard'); updateCounts();
}
function applyRoleNavigation(){
  const role=currentUser.role;
  $$('.admin-only').forEach(el=>el.classList.toggle('hidden',role!=='System Administrator'));
  $$('.manager-only').forEach(el=>el.classList.toggle('hidden',role!=='Factory Manager'));
  // Security Officers monitor and review incidents. Managers receive report access. Administrators configure the system.
  if(role==='Factory Manager'){
    $$('.nav-item[data-page="monitoring"], .nav-item[data-page="incidents"]').forEach(el=>el.classList.add('hidden'));
  } else {
    $$('.nav-item[data-page="monitoring"], .nav-item[data-page="incidents"]').forEach(el=>el.classList.remove('hidden'));
  }
}
function updateDate(){ $('#topbarDate').textContent=new Date().toLocaleDateString([], {weekday:'short',month:'short',day:'numeric',year:'numeric'}).toUpperCase(); }
function updateCounts(){
  $('#navCameraCount').textContent=String(data.cameras.length).padStart(2,'0');
  $('#navIncidentCount').textContent=data.incidents.filter(i=>i.status==='New').length;
}
function permitted(page){
  if(!currentUser) return false;
  const role=currentUser.role;
  if(page==='dashboard') return true;
  if(page==='monitoring'||page==='incidents') return role!=='Factory Manager';
  if(page==='management'||page==='users') return role==='System Administrator';
  if(page==='reports') return role==='Factory Manager';
  return false;
}
function navTo(page){
  if(!permitted(page)){showToast('This section is not available for your account role.','error');return;}
  currentPage=page; renderPage(page);
  $$('.nav-item').forEach(el=>el.classList.toggle('active',el.dataset.page===page));
  $('#breadcrumbPage').textContent=pageTitle(page).toUpperCase();
  $('#sidebar').classList.remove('open');
  window.scrollTo({top:0,behavior:'smooth'});
}
function pageTitle(page){return ({dashboard:'Dashboard',monitoring:'Live Monitoring',incidents:'Incident Management',management:'Cameras & Restricted Zones',users:'User Management',reports:'Security Reports'})[page] || 'Dashboard';}
function pageIntro(page){return ({dashboard:'A real-time overview of camera health and factory security activity.',monitoring:'Review connected camera feeds and monitor predefined restricted zones.',incidents:'Review detected events, inspect available evidence, and update incident status.',management:'Maintain camera connections and configure the factory restricted zones.',users:'Manage authorized accounts and the system roles assigned to each user.',reports:'Review incident trends and export a summary of recorded security events.'})[page] || '';}
function pageHeader(page,action=''){
  return `<div class="page-heading"><div><div class="eyebrow">FACTORY SECURITY / ${currentUser.role.toUpperCase()}</div><h1>${pageTitle(page)}</h1><p>${pageIntro(page)}</p></div><div class="heading-actions">${action}</div></div>`;
}
function renderPage(page){
  if(!permitted(page)) page='dashboard';
  currentPage=page;
  $('#breadcrumbPage').textContent=pageTitle(page).toUpperCase();
  $('#pageContent').innerHTML = ({dashboard:renderDashboard,monitoring:renderMonitoring,incidents:renderIncidents,management:renderManagement,users:renderUsers,reports:renderReports})[page]();
  updateCounts();
  if(page==='dashboard') attachDashboardVideo();
  if(page==='monitoring') attachMonitoringVideo();
}
function cameraVideo(camera){return camera.video || VIDEO_1;}
function videoMarkup(camera,extraClass=''){
  const detectionActive = activeDemoDetection && activeDemoDetection.cameraId === camera.id && activeDemoDetection.expiresAt > Date.now();
  const detectionOverlay = detectionActive ? '<div class="demo-detection-box"><span>PERSON · TEST EVENT</span></div><div class="demo-detection-note">SIMULATED ALERT — NOT AI DETECTION</div>' : '';
  return `<div class="video-frame ${extraClass}"><video src="${escapeHTML(cameraVideo(camera))}" muted autoplay loop playsinline controls preload="metadata"></video>${detectionOverlay}<div class="video-overlay"><div class="video-topline"><span class="feed-tag">${escapeHTML(camera.id)} · ${escapeHTML(camera.name.toUpperCase())}</span><span class="rec-label">DEMO</span></div><div class="video-bottomline"><span class="feed-tag">${escapeHTML(camera.location)}</span><span class="feed-tag">SIMULATED FEED</span></div></div></div>`;
}
function attachDashboardVideo(){const v=$('#dashboardVideo'); if(v){v.play().catch(()=>{});}}
function attachMonitoringVideo(){const v=$('#monitoringVideo'); if(v){v.play().catch(()=>{});}}
function cameraPreviewMarkup(camera){
  return `<div class="camera-preview">${videoMarkup(camera)}<div class="camera-caption"><div><b>${escapeHTML(camera.name)}</b><small>${escapeHTML(camera.location)} · ${escapeHTML(camera.id)}</small></div><span class="status-pill ${camera.status==='Online'?'status-online':'status-offline'}">${camera.status}</span></div></div>`;
}
function recentIncidentRows(items,limit=4){
  return items.slice(0,limit).map(item=>{
    const cam=getCamera(item.cameraId);
    return `<div class="incident-row"><span class="severity-dot ${item.severity==='Medium'?'medium':item.severity==='Low'?'low':''}"></span><div><b>${escapeHTML(item.type)}</b><small>${escapeHTML(cam.name)} · ${escapeHTML(item.id)}</small></div><time>${relativeTime(item.createdAt)}</time></div>`;
  }).join('') || `<div class="empty-state">No incidents recorded yet.</div>`;
}
function renderDashboard(){
  const online=data.cameras.filter(c=>c.status==='Online').length;
  const open=data.incidents.filter(i=>i.status!=='Resolved').length;
  const today=data.incidents.filter(i=>new Date(i.createdAt).toDateString()===new Date().toDateString()).length;
  const mainCamera=data.cameras.find(c=>c.status==='Online')||data.cameras[0];
  const sorted=[...data.incidents].sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
  const canReview=currentUser.role!=='Factory Manager';
  return `${pageHeader('dashboard',currentUser.role==='Security Officer'?'<button class="btn btn-primary" data-action="simulate-intrusion">＋ Simulate test intrusion</button>':'')}
    <section class="kpi-grid">
      <article class="kpi-card"><div class="kpi-top">Connected Cameras <span class="kpi-icon">▣</span></div><div class="kpi-value">${online}<span class="muted" style="font-size:14px"> / ${data.cameras.length}</span></div><div class="kpi-note"><strong>${data.cameras.length-online} offline</strong> camera connection(s)</div></article>
      <article class="kpi-card"><div class="kpi-top">Open Incidents <span class="kpi-icon" style="color:var(--red);background:#3b252e">◈</span></div><div class="kpi-value">${open}</div><div class="kpi-note"><strong>${data.incidents.filter(i=>i.status==='New').length} new</strong> awaiting acknowledgement</div></article>
      <article class="kpi-card"><div class="kpi-top">Events Today <span class="kpi-icon" style="color:var(--amber);background:#3d3423">⌁</span></div><div class="kpi-value">${today}</div><div class="kpi-note">Recorded security events</div></article>
      <article class="kpi-card"><div class="kpi-top">Restricted Zones <span class="kpi-icon" style="color:var(--purple);background:#302a45">⌖</span></div><div class="kpi-value">${data.zones.length}</div><div class="kpi-note">Configured monitoring areas</div></article>
    </section>
    <section class="dashboard-grid">
      <article class="panel"><div class="panel-header"><div><div class="panel-title">Camera Overview</div><div class="panel-subtitle">Sample surveillance feed · ${escapeHTML(mainCamera?.id||'No camera')}</div></div>${canReview?'<button class="subtle-link" data-nav="monitoring">Open monitoring ↗</button>':''}</div>${cameraPreviewMarkup(mainCamera)}</article>
      <article class="panel"><div class="panel-header"><div><div class="panel-title">Recent Incidents</div><div class="panel-subtitle">Latest recorded security events</div></div>${canReview?'<button class="subtle-link" data-nav="incidents">View all ↗</button>':''}</div><div class="incident-list">${recentIncidentRows(sorted,5)}</div></article>
    </section>
    <section class="bottom-grid">
      <article class="panel"><div class="panel-header"><div><div class="panel-title">Camera Connectivity</div><div class="panel-subtitle">Connection health across monitored areas</div></div><span class="status-pill ${online===data.cameras.length?'status-online':'status-warning'}">${online===data.cameras.length?'All online':`${data.cameras.length-online} offline`}</span></div><div class="camera-status-list">${data.cameras.map(c=>`<div class="camera-status-row"><div class="camera-ident"><span class="camera-thumb">▣</span><span><b>${escapeHTML(c.name)}</b><small>${escapeHTML(c.id)} · ${escapeHTML(c.location)}</small></span></div><span class="status-pill ${c.status==='Online'?'status-online':'status-offline'}">${c.status}</span></div>`).join('')}</div></article>
      <article class="panel"><div class="panel-header"><div><div class="panel-title">System Activity</div><div class="panel-subtitle">Latest system notifications</div></div><span class="text-accent" style="font-size:9px">● LIVE STATUS</span></div><div class="activity-box">${data.systemEvents.slice().sort((a,b)=>new Date(b.time)-new Date(a.time)).slice(0,4).map(e=>`<div class="activity-item"><span class="activity-symbol">${e.kind==='warning'?'!':e.kind==='success'?'✓':'↗'}</span><span><b>${escapeHTML(e.message)}</b><small>${relativeTime(e.time)}</small></span></div>`).join('')}</div></article>
    </section>`;
}
function renderMonitoring(){
  const camera=data.cameras.find(c=>c.id===selectedCameraId)||data.cameras[0];
  const online=data.cameras.filter(c=>c.status==='Online').length;
  return `${pageHeader('monitoring','<button class="btn btn-secondary" data-action="refresh-feeds">↻ Refresh feeds</button><button class="btn btn-primary" data-action="simulate-intrusion">＋ Simulate test intrusion</button>')}
    <section class="monitoring-layout">
      <article class="panel main-feed"><div class="panel-header" style="padding:1px 1px 13px;border:0"><div><div class="panel-title">Live Camera Feed</div><div class="panel-subtitle">Select a camera to inspect its sample footage</div></div><span class="status-pill ${camera.status==='Online'?'status-online':'status-offline'}">${camera.status}</span></div>
        <div id="monitoringVideoWrap">${camera.status==='Online'?videoMarkup(camera):`<div class="video-frame"><div class="offline-overlay"><span class="offline-icon">⌁</span><b>Camera disconnected</b><small>No video stream is available for this camera.</small></div></div>`}</div>
        <div class="feed-details"><div><h3>${escapeHTML(camera.name)} <span class="muted">· ${escapeHTML(camera.id)}</span></h3><p>${escapeHTML(camera.location)} · ${camera.status==='Online'?'Connection stable':'Connection unavailable'}</p></div><div class="feed-controls"><button class="btn btn-secondary btn-small" data-action="view-camera-incidents" data-id="${camera.id}">Related incidents</button></div></div>
      </article>
      <aside class="panel"><div class="panel-header"><div><div class="panel-title">Available Cameras</div><div class="panel-subtitle">${online} of ${data.cameras.length} connected</div></div><span class="status-pill ${online===data.cameras.length?'status-online':'status-warning'}">${online} ONLINE</span></div><div class="camera-selector">${data.cameras.map(c=>`<button class="camera-select-card ${camera.id===c.id?'active':''}" data-action="select-camera" data-id="${c.id}"><span class="camera-thumb">▣</span><span><b>${escapeHTML(c.name)}</b><small>${escapeHTML(c.id)} · ${escapeHTML(c.location)}</small></span><span class="status-pill ${c.status==='Online'?'status-online':'status-offline'}">${c.status}</span></button>`).join('')}</div><p class="feed-note">Sample footage is stored locally in this project. It simulates a camera stream and is not connected to a physical CCTV device or AI detection service.</p></aside>
    </section>
    <section class="monitoring-bottom"><article class="panel"><div class="panel-header"><div><div class="panel-title">Restricted Zones</div><div class="panel-subtitle">Areas configured for access monitoring</div></div></div><div class="zone-list">${data.zones.map(z=>`<div class="zone-row"><div><b><span class="zone-indicator"></span>${escapeHTML(z.name)}</b><small>${escapeHTML(getCamera(z.cameraId).name)} · ${escapeHTML(z.description)}</small></div><span class="status-pill ${z.level==='High'?'status-critical':'status-warning'}">${z.level} risk</span></div>`).join('')||'<div class="empty-state">No restricted zones configured.</div>'}</div></article><article class="panel"><div class="panel-header"><div><div class="panel-title">Recent Monitoring Events</div><div class="panel-subtitle">Events detected and stored for review</div></div><button class="subtle-link" data-nav="incidents">Manage incidents ↗</button></div><div class="incident-list">${recentIncidentRows([...data.incidents].sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)),3)}</div></article></section>`;
}
function renderIncidents(){
  const items=[...data.incidents].sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)).filter(i=>(incidentFilter==='All'||i.status===incidentFilter)&&(`${i.id} ${i.type} ${i.cameraId} ${getCamera(i.cameraId).name}`).toLowerCase().includes(incidentSearch.toLowerCase()));
  return `${pageHeader('incidents','<button class="btn btn-secondary" data-action="export-csv">↓ Export CSV</button><button class="btn btn-primary" data-action="simulate-intrusion">＋ Simulate test intrusion</button>')}
    <section class="panel"><div class="filter-row"><input class="search-input" id="incidentSearch" placeholder="Search incident, camera or ID..." value="${escapeHTML(incidentSearch)}" /><select class="select-control" id="incidentFilter"><option ${incidentFilter==='All'?'selected':''}>All</option>${['New','Acknowledged','Under Review','Resolved'].map(s=>`<option ${incidentFilter===s?'selected':''}>${s}</option>`).join('')}</select><span class="filter-spacer"></span><span class="muted" style="font-size:9px">${items.length} RECORD${items.length===1?'':'S'}</span></div>
    <div class="table-wrap"><table><thead><tr><th>INCIDENT</th><th>CAMERA / LOCATION</th><th>TYPE</th><th>SEVERITY</th><th>DATE & TIME</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>${items.map(i=>{const c=getCamera(i.cameraId);return `<tr><td><span class="table-primary">${escapeHTML(i.id)}</span><span class="table-secondary">${escapeHTML(i.zoneId||'')}</span></td><td><span class="table-primary">${escapeHTML(c.name)}</span><span class="table-secondary">${escapeHTML(c.location)}</span></td><td>${escapeHTML(i.type)}</td><td><span class="status-pill ${i.severity==='High'?'status-critical':i.severity==='Medium'?'status-warning':'status-acknowledged'}">${i.severity}</span></td><td>${dateTimeLabel(i.createdAt)}</td><td><span class="status-pill ${statusClass(i.status)}">${i.status}</span></td><td><button class="table-action" data-action="incident-detail" data-id="${i.id}">View details ↗</button></td></tr>`;}).join('')||'<tr><td colspan="7"><div class="empty-state">No incidents match your filters.</div></td></tr>'}</tbody></table></div></section>
    <div class="report-note">DEMO NOTE: These are sample incident records. Use “Simulate test intrusion” to create a new demonstration event and try the review workflow. No automatic AI detection is running.</div>`;
}
function statusClass(status){return status==='New'?'status-new':status==='Acknowledged'?'status-acknowledged':status==='Under Review'?'status-review':'status-resolved';}
function renderManagement(){
  return `${pageHeader('management','<button class="btn btn-primary" data-action="add-camera">＋ Add camera</button><button class="btn btn-secondary" data-action="add-zone">＋ Add restricted zone</button>')}
    <section class="management-grid">
      <article class="panel"><div class="panel-header"><div><div class="panel-title">Camera Management</div><div class="panel-subtitle">Configure cameras and monitor connection status</div></div><span class="muted" style="font-size:9px">${data.cameras.length} CAMERAS</span></div><div class="table-wrap"><table><thead><tr><th>CAMERA</th><th>LOCATION</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>${data.cameras.map(c=>`<tr><td><span class="table-primary">${escapeHTML(c.name)}</span><span class="table-secondary">${escapeHTML(c.id)}</span></td><td>${escapeHTML(c.location)}</td><td><span class="status-pill ${c.status==='Online'?'status-online':'status-offline'}">${c.status}</span></td><td><div class="inline-actions"><button class="icon-button" title="Edit camera" data-action="edit-camera" data-id="${c.id}">Edit</button><button class="icon-button" title="Toggle connection" data-action="toggle-camera" data-id="${c.id}">${c.status==='Online'?'Disconnect':'Reconnect'}</button></div></td></tr>`).join('')||'<tr><td colspan="4"><div class="empty-state">No cameras have been added.</div></td></tr>'}</tbody></table></div></article>
      <article class="panel"><div class="panel-header"><div><div class="panel-title">Restricted Zone Configuration</div><div class="panel-subtitle">Define areas that require access monitoring</div></div><span class="muted" style="font-size:9px">${data.zones.length} ZONES</span></div>${data.zones.map(z=>`<div class="zone-config"><div><b><span class="zone-indicator"></span>${escapeHTML(z.name)}</b><small>${escapeHTML(getCamera(z.cameraId).name)} · ${z.level} risk</small></div><div class="inline-actions"><button class="icon-button" data-action="edit-zone" data-id="${z.id}">Edit</button><button class="icon-button delete" data-action="delete-zone" data-id="${z.id}">×</button></div></div>`).join('')||'<div class="empty-state">No restricted zones have been configured.</div>'}</article>
    </section>
    <section class="panel" style="margin-top:15px"><div class="panel-header"><div><div class="panel-title">Camera Connectivity Events</div><div class="panel-subtitle">Connection changes and system notifications</div></div></div><div class="activity-box">${data.systemEvents.filter(e=>/CAM-|camera|connection/i.test(e.message)).slice().sort((a,b)=>new Date(b.time)-new Date(a.time)).map(e=>`<div class="activity-item"><span class="activity-symbol">${e.kind==='warning'?'!':'✓'}</span><span><b>${escapeHTML(e.message)}</b><small>${dateTimeLabel(e.time)}</small></span></div>`).join('')||'<div class="empty-state">No camera connectivity events recorded.</div>'}</div></section>`;
}
function renderUsers(){
  return `${pageHeader('users','<button class="btn btn-primary" data-action="add-user">＋ Add user</button>')}
    <section class="panel"><div class="panel-header"><div><div class="panel-title">Authorized Users</div><div class="panel-subtitle">Accounts and role-based access to system functions</div></div><span class="muted" style="font-size:9px">${data.users.length} ACCOUNTS</span></div><div class="table-wrap"><table><thead><tr><th>USER</th><th>EMAIL</th><th>ROLE</th><th>ACCOUNT STATUS</th><th>ACTIONS</th></tr></thead><tbody>${data.users.map(u=>`<tr><td><span class="table-primary">${escapeHTML(u.name)}</span><span class="table-secondary">${escapeHTML(u.id)}</span></td><td>${escapeHTML(u.email)}</td><td>${escapeHTML(u.role)}</td><td><span class="status-pill ${u.active?'status-online':'status-offline'}">${u.active?'Active':'Inactive'}</span></td><td><div class="inline-actions"><button class="icon-button" data-action="toggle-user" data-id="${u.id}">${u.active?'Deactivate':'Activate'}</button>${u.id!=='USR-001'&&u.id!=='USR-002'&&u.id!=='USR-003'?`<button class="icon-button delete" data-action="delete-user" data-id="${u.id}">Delete</button>`:''}</div></td></tr>`).join('')||'<tr><td colspan="5"><div class="empty-state">No user accounts found.</div></td></tr>'}</tbody></table></div></section>
    <div class="report-note">Access is demonstrated through role-based navigation in this browser. This frontend-only demo does not provide production authentication, password hashing, or server-side access control.</div>`;
}
function renderReports(){
  let items=data.incidents;
  if(reportRange!=='all') items=items.filter(i=>(Date.now()-new Date(i.createdAt).getTime())<=Number(reportRange)*86400000);
  const high=items.filter(i=>i.severity==='High').length, med=items.filter(i=>i.severity==='Medium').length, low=items.filter(i=>i.severity==='Low').length;
  const resolved=items.filter(i=>i.status==='Resolved').length;
  const total=items.length;
  const byCamera=data.cameras.map(c=>({name:c.name,count:items.filter(i=>i.cameraId===c.id).length}));
  const max=Math.max(1,...byCamera.map(c=>c.count));
  const bySeverity=[['High',high,'#ff7481'],['Medium',med,'#f2bd64'],['Low',low,'#78b3ff']];
  return `${pageHeader('reports','<button class="btn btn-secondary" data-action="export-csv">↓ Export CSV</button>')}
    <div class="filter-row" style="padding:0 0 15px;border:0"><span class="muted" style="font-size:10px">REPORTING PERIOD</span><select class="select-control" id="reportRange"><option value="7" ${reportRange==='7'?'selected':''}>Last 7 days</option><option value="30" ${reportRange==='30'?'selected':''}>Last 30 days</option><option value="all" ${reportRange==='all'?'selected':''}>All records</option></select><span class="muted" style="font-size:9px;margin-left:auto">UPDATED ${new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</span></div>
    <section class="report-kpis"><article class="report-card"><small>Total incidents</small><b>${total}</b></article><article class="report-card"><small>Resolved incidents</small><b class="text-accent">${resolved}</b></article><article class="report-card"><small>Resolution rate</small><b>${total?Math.round(resolved/total*100):0}%</b></article></section>
    <section class="report-grid"><article class="panel"><div class="panel-header"><div><div class="panel-title">Incidents by Camera</div><div class="panel-subtitle">Recorded events per monitored location</div></div></div><div class="chart-area"><div class="bar-chart">${byCamera.map(c=>`<div class="bar-column"><div class="bar" style="height:${Math.max(2,c.count/max*100)}%"><span>${c.count}</span></div><small>${escapeHTML(c.name.split(' ')[0])}</small></div>`).join('')||'<div class="empty-state">No data available.</div>'}</div><div class="legend"><span><i></i>Recorded incidents</span></div></div></article>
    <article class="panel"><div class="panel-header"><div><div class="panel-title">Severity Distribution</div><div class="panel-subtitle">Incidents grouped by severity level</div></div></div><div class="meter-list">${bySeverity.map(([label,count])=>`<div class="meter-row"><div class="meter-label"><span>${label} severity</span><b>${count}</b></div><div class="meter-track"><div class="meter-fill" style="width:${total?count/total*100:0}%;background:${label==='High'?'linear-gradient(90deg,#c64e60,#ff8490)':label==='Medium'?'linear-gradient(90deg,#ba8738,#f4c66d)':'linear-gradient(90deg,#4e81c1,#82bdff)'}"></div></div></div>`).join('')}</div></article></section>
    <section class="panel" style="margin-top:15px"><div class="panel-header"><div><div class="panel-title">Incident Summary</div><div class="panel-subtitle">Current reporting period</div></div><span class="muted" style="font-size:9px">${total} RECORDS</span></div><div class="table-wrap"><table><thead><tr><th>INCIDENT</th><th>CAMERA</th><th>SEVERITY</th><th>DATE</th><th>STATUS</th></tr></thead><tbody>${items.slice().sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)).map(i=>`<tr><td><span class="table-primary">${i.id}</span><span class="table-secondary">${escapeHTML(i.type)}</span></td><td>${escapeHTML(getCamera(i.cameraId).name)}</td><td>${i.severity}</td><td>${dateTimeLabel(i.createdAt)}</td><td><span class="status-pill ${statusClass(i.status)}">${i.status}</span></td></tr>`).join('')||'<tr><td colspan="5"><div class="empty-state">No incidents in this period.</div></td></tr>'}</tbody></table></div></section>
    <div class="report-note">Reports are generated from the demonstration incident records stored in this browser. Export CSV creates a local file for review.</div>`;
}

function showToast(message,type='success'){
  const region=$('#toastRegion');const toast=document.createElement('div');toast.className=`toast ${type==='error'?'error':''}`;toast.textContent=message;region.appendChild(toast);setTimeout(()=>toast.remove(),3400);
}
function openModal(title,body,footer=''){
  $('#modalCard').innerHTML=`<div class="modal-head"><h2 id="modalTitle">${title}</h2><button class="modal-close" data-action="close-modal" aria-label="Close">×</button></div><div class="modal-body">${body}</div>${footer?`<div class="modal-foot">${footer}</div>`:''}`;
  $('#modalBackdrop').classList.remove('hidden');
}
function closeModal(){$('#modalBackdrop').classList.add('hidden');$('#modalCard').innerHTML='';}
function incidentDetail(id){
  const item=data.incidents.find(i=>i.id===id);if(!item)return;
  const cam=getCamera(item.cameraId),zone=getZone(item.zoneId);
  const body=`<span class="status-pill ${statusClass(item.status)}">${item.status}</span><div class="detail-grid"><div class="detail-cell"><small>Incident ID</small><b>${escapeHTML(item.id)}</b></div><div class="detail-cell"><small>Severity</small><b>${escapeHTML(item.severity)}</b></div><div class="detail-cell"><small>Camera / Location</small><b>${escapeHTML(cam.name)}</b></div><div class="detail-cell"><small>Date & Time</small><b>${dateTimeLabel(item.createdAt)}</b></div><div class="detail-cell"><small>Restricted Zone</small><b>${escapeHTML(zone.name)}</b></div><div class="detail-cell"><small>Event Type</small><b>${escapeHTML(item.type)}</b></div></div><p class="detail-description">${escapeHTML(item.description)}</p><div class="modal-video">${videoMarkup({...cam,video:item.evidence||cam.video})}</div><p class="muted" style="font-size:9px;line-height:1.5">Evidence preview uses locally stored sample footage for demonstration only.</p>`;
  let buttons='';
  if(item.status==='New') buttons+=`<button class="btn btn-secondary" data-action="set-incident-status" data-id="${id}" data-status="Acknowledged">Acknowledge</button>`;
  if(item.status==='Acknowledged') buttons+=`<button class="btn btn-secondary" data-action="set-incident-status" data-id="${id}" data-status="Under Review">Start review</button>`;
  if(item.status!=='Resolved') buttons+=`<button class="btn btn-primary" data-action="set-incident-status" data-id="${id}" data-status="Resolved">Mark resolved</button>`;
  buttons+=`<button class="btn btn-secondary" data-action="close-modal">Close</button>`;
  openModal(`Incident details · ${escapeHTML(item.id)}`,body,buttons);
  const v=$('#modalCard video');if(v)v.play().catch(()=>{});
}
function openCameraForm(id=null){
  const camera=id?data.cameras.find(c=>c.id===id):null;
  const body=`<form id="cameraForm"><div class="form-grid"><div class="form-field"><label for="cameraName">Camera name</label><input class="form-control" id="cameraName" name="name" required value="${escapeHTML(camera?.name||'')}" placeholder="e.g. Packaging Hall" /></div><div class="form-field"><label for="cameraLocation">Location</label><input class="form-control" id="cameraLocation" name="location" required value="${escapeHTML(camera?.location||'')}" placeholder="Factory area" /></div><div class="form-field"><label for="cameraStatus">Connection status</label><select class="form-control" id="cameraStatus" name="status"><option ${camera?.status==='Online'?'selected':''}>Online</option><option ${camera?.status==='Offline'?'selected':''}>Offline</option></select></div><div class="form-field"><label for="cameraVideo">Sample feed</label><select class="form-control" id="cameraVideo" name="video"><option value="${VIDEO_1}" ${(camera?.video||VIDEO_1)===VIDEO_1?'selected':''}>North Storage sample</option><option value="${VIDEO_2}" ${camera?.video===VIDEO_2?'selected':''}>Loading Bay sample</option></select></div></div><p class="muted" style="font-size:9px">Camera setup is stored locally. No physical CCTV connection is created.</p><button class="hidden" type="submit"></button></form>`;
  openModal(camera?'Edit camera':'Add camera',body,`<button class="btn btn-secondary" data-action="close-modal">Cancel</button><button class="btn btn-primary" data-action="submit-camera">Save camera</button>`);
  $('#cameraForm').addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.currentTarget);const obj={name:f.get('name').trim(),location:f.get('location').trim(),status:f.get('status'),video:f.get('video')};if(camera)Object.assign(camera,obj);else data.cameras.push({id:makeId('CAM'),...obj});saveData();closeModal();renderPage('management');showToast(camera?'Camera updated.':'Camera added.');});
}
function openZoneForm(id=null){
  const zone=id?data.zones.find(z=>z.id===id):null;
  const body=`<form id="zoneForm"><div class="form-field"><label for="zoneName">Restricted zone name</label><input class="form-control" id="zoneName" name="name" required value="${escapeHTML(zone?.name||'')}" placeholder="e.g. Main Control Room" /></div><div class="form-grid"><div class="form-field"><label for="zoneCamera">Associated camera</label><select class="form-control" name="cameraId" id="zoneCamera">${data.cameras.map(c=>`<option value="${c.id}" ${zone?.cameraId===c.id?'selected':''}>${escapeHTML(c.name)}</option>`).join('')}</select></div><div class="form-field"><label for="zoneLevel">Risk level</label><select class="form-control" name="level" id="zoneLevel"><option ${zone?.level==='High'?'selected':''}>High</option><option ${zone?.level==='Medium'?'selected':''}>Medium</option><option ${zone?.level==='Low'?'selected':''}>Low</option></select></div></div><div class="form-field"><label for="zoneDescription">Access note</label><input class="form-control" id="zoneDescription" name="description" value="${escapeHTML(zone?.description||'Authorized personnel only.')}" /></div></form>`;
  openModal(zone?'Edit restricted zone':'Add restricted zone',body,`<button class="btn btn-secondary" data-action="close-modal">Cancel</button><button class="btn btn-primary" data-action="submit-zone">Save zone</button>`);
  $('#zoneForm').addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.currentTarget);const obj={name:f.get('name').trim(),cameraId:f.get('cameraId'),level:f.get('level'),description:f.get('description').trim()};if(zone)Object.assign(zone,obj);else data.zones.push({id:makeId('ZONE'),...obj});saveData();closeModal();renderPage('management');showToast(zone?'Restricted zone updated.':'Restricted zone added.');});
}
function openUserForm(){
  const body=`<form id="userForm"><div class="form-grid"><div class="form-field"><label for="userName">Full name</label><input class="form-control" id="userName" name="name" required placeholder="Full name" /></div><div class="form-field"><label for="userEmail">Email address</label><input class="form-control" id="userEmail" name="email" type="email" required placeholder="name@factory.demo" /></div><div class="form-field"><label for="userRole">System role</label><select class="form-control" name="role" id="userRole"><option>Security Officer</option><option>System Administrator</option><option>Factory Manager</option></select></div><div class="form-field"><label for="userPassword">Demo password</label><input class="form-control" id="userPassword" name="password" value="Demo123" required /></div></div><p class="muted" style="font-size:9px">This creates a local demo account. It is not a secure production user account.</p></form>`;
  openModal('Add authorized user',body,`<button class="btn btn-secondary" data-action="close-modal">Cancel</button><button class="btn btn-primary" data-action="submit-user">Create user</button>`);
  $('#userForm').addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.currentTarget);const email=f.get('email').trim().toLowerCase();if(data.users.some(u=>u.email.toLowerCase()===email)){showToast('An account with this email already exists.','error');return;}data.users.push({id:makeId('USR'),name:f.get('name').trim(),email,password:f.get('password'),role:f.get('role'),active:true});saveData();closeModal();renderPage('users');showToast('Demo user account created.');});
}
function simulateIntrusion(cameraId=selectedCameraId){
  const camera=getCamera(cameraId);if(camera.status!=='Online'){showToast('The selected camera is offline. Reconnect it before creating a test event.','error');return;}
  const zone=data.zones.find(z=>z.cameraId===cameraId)||data.zones[0];
  const item={id:makeId('INC'),cameraId,zoneId:zone?.id||'N/A',type:'Restricted-area entry',severity:Math.random()>.45?'High':'Medium',status:'New',description:`A simulated test event was created for ${camera.name}. This event demonstrates the incident notification and review workflow; it was not detected by an AI model.`,createdAt:new Date().toISOString(),evidence:camera.video};
  activeDemoDetection={cameraId,expiresAt:Date.now()+12000};
  window.setTimeout(()=>{if(activeDemoDetection?.cameraId===cameraId&&activeDemoDetection.expiresAt<=Date.now()){activeDemoDetection=null;if(currentPage==='dashboard'||currentPage==='monitoring')renderPage(currentPage);}},12100);
  data.incidents.unshift(item);data.systemEvents.unshift({id:makeId('EVT'),message:`${item.id} test intrusion event created for ${camera.id}.`,time:new Date().toISOString(),kind:'warning'});saveData();updateCounts();
  if(currentPage==='dashboard'||currentPage==='incidents'||currentPage==='monitoring')renderPage(currentPage);
  showToast(`Test intrusion event ${item.id} created.`);
}
function toggleCamera(id){
  const c=data.cameras.find(cam=>cam.id===id);if(!c)return;c.status=c.status==='Online'?'Offline':'Online';
  data.systemEvents.unshift({id:makeId('EVT'),message:`${c.id} (${c.name}) reported ${c.status.toLowerCase()} connection status.`,time:new Date().toISOString(),kind:c.status==='Online'?'success':'warning'});
  saveData();if(selectedCameraId===id&&c.status==='Offline'&&currentPage==='monitoring')renderPage('monitoring');else renderPage(currentPage);showToast(`${c.name}: ${c.status==='Online'?'connection restored':'camera disconnected'}.`,c.status==='Online'?'success':'error');
}
function exportCSV(){
  const rows=[['Incident ID','Camera ID','Camera Name','Zone ID','Type','Severity','Status','Date & Time','Description'],...data.incidents.map(i=>[i.id,i.cameraId,getCamera(i.cameraId).name,i.zoneId,i.type,i.severity,i.status,new Date(i.createdAt).toISOString(),i.description])];
  const csv=rows.map(row=>row.map(v=>`"${String(v??'').replace(/"/g,'""')}"`).join(',')).join('\r\n');
  const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='factory-security-incidents.csv';a.click();URL.revokeObjectURL(url);showToast('Incident report exported as CSV.');
}
function setIncidentStatus(id,status){const item=data.incidents.find(i=>i.id===id);if(!item)return;item.status=status;data.systemEvents.unshift({id:makeId('EVT'),message:`${id} status changed to ${status}.`,time:new Date().toISOString(),kind:'info'});saveData();closeModal();renderPage(currentPage);showToast(`${id} updated to ${status}.`);}

// Login
$('#togglePassword').addEventListener('click',()=>{
  const passwordInput=$('#loginPassword');
  const showPassword=passwordInput.type==='password';
  passwordInput.type=showPassword?'text':'password';
  const label=showPassword?'Hide password':'Show password';
  $('#togglePassword').setAttribute('aria-label',label);
  $('#togglePassword').setAttribute('title',label);
  $('#togglePassword').setAttribute('aria-pressed',String(showPassword));
});
$('#loginForm').addEventListener('submit',e=>{
  e.preventDefault();const email=$('#loginEmail').value.trim().toLowerCase();const password=$('#loginPassword').value;
  const user=data.users.find(u=>u.email.toLowerCase()===email&&u.password===password&&u.active);
  if(!user){$('#loginError').textContent='Account not found, password incorrect, or account inactive.';return;}
  $('#loginError').textContent='';openApp(user);
});
$$('.demo-account').forEach(button=>button.addEventListener('click',()=>{$('#loginEmail').value=button.dataset.email;$('#loginPassword').value='Demo123';$('#loginError').textContent='';$('#loginForm').requestSubmit();}));
$('#logoutButton').addEventListener('click',()=>{currentUser=null;$('#appShell').classList.add('hidden');$('#loginScreen').classList.remove('hidden');$('#loginPassword').value='Demo123';$('#loginEmail').value='security@factory.demo';});
$('#mobileMenu').addEventListener('click',()=>$('#sidebar').classList.toggle('open'));
$('#alertsButton').addEventListener('click',()=>showToast(`${data.incidents.filter(i=>i.status==='New').length} new incident(s) awaiting acknowledgement.`));
$('#mainNav').addEventListener('click',e=>{const btn=e.target.closest('[data-page]');if(btn)navTo(btn.dataset.page);});
$('#pageContent').addEventListener('click',e=>{
  const nav=e.target.closest('[data-nav]');if(nav){navTo(nav.dataset.nav);return;}
  const btn=e.target.closest('[data-action]');if(!btn)return;
  const {action,id,status}=btn.dataset;
  switch(action){
    case 'simulate-intrusion':simulateIntrusion();break;
    case 'refresh-feeds':renderPage('monitoring');showToast('Camera status refreshed.');break;
    case 'select-camera':selectedCameraId=id;renderPage('monitoring');break;
    case 'view-camera-incidents':incidentSearch=id;incidentFilter='All';navTo('incidents');break;
    case 'incident-detail':incidentDetail(id);break;
    case 'set-incident-status':setIncidentStatus(id,status);break;
    case 'export-csv':exportCSV();break;
    case 'add-camera':openCameraForm();break;
    case 'edit-camera':openCameraForm(id);break;
    case 'toggle-camera':toggleCamera(id);break;
    case 'add-zone':if(data.cameras.length)openZoneForm();else showToast('Add a camera before configuring a restricted zone.','error');break;
    case 'edit-zone':openZoneForm(id);break;
    case 'delete-zone':if(confirm('Delete this restricted zone?')){data.zones=data.zones.filter(z=>z.id!==id);saveData();renderPage('management');showToast('Restricted zone removed.');}break;
    case 'add-user':openUserForm();break;
    case 'toggle-user':{const u=data.users.find(x=>x.id===id);if(u){u.active=!u.active;saveData();renderPage('users');showToast(`${u.name} ${u.active?'activated':'deactivated'}.`);}}break;
    case 'delete-user':if(confirm('Delete this demo user account?')){data.users=data.users.filter(u=>u.id!==id);saveData();renderPage('users');showToast('Demo account deleted.');}break;
    case 'submit-camera':$('#cameraForm').requestSubmit();break;
    case 'submit-zone':$('#zoneForm').requestSubmit();break;
    case 'submit-user':$('#userForm').requestSubmit();break;
    case 'close-modal':closeModal();break;
  }
});
$('#pageContent').addEventListener('input',e=>{
  if(e.target.id==='incidentSearch'){incidentSearch=e.target.value;const pos=e.target.selectionStart;renderPage('incidents');const input=$('#incidentSearch');input.focus();input.setSelectionRange(pos,pos);}
});
$('#pageContent').addEventListener('change',e=>{
  if(e.target.id==='incidentFilter'){incidentFilter=e.target.value;renderPage('incidents');}
  if(e.target.id==='reportRange'){reportRange=e.target.value;renderPage('reports');}
});
$('#modalCard').addEventListener('click',e=>{
  const btn=e.target.closest('[data-action]');if(!btn)return;
  const action=btn.dataset.action;
  if(action==='close-modal') closeModal();
  if(action==='set-incident-status') setIncidentStatus(btn.dataset.id,btn.dataset.status);
  if(action==='submit-camera') $('#cameraForm')?.requestSubmit();
  if(action==='submit-zone') $('#zoneForm')?.requestSubmit();
  if(action==='submit-user') $('#userForm')?.requestSubmit();
});
$('#modalBackdrop').addEventListener('click',e=>{if(e.target.id==='modalBackdrop')closeModal();});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal();});

// Keep login ready and data persistent on this computer.
updateDate();
