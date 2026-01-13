
/* ---------------------------
   Storage
--------------------------- */
const LS_KEYS = {
  students: "sams_students_v4",
  teachers: "sams_teachers_v4",
  attendance: "sams_attendance_v4",
  activity: "sams_activity_v4",
  session: "sams_session_v4"
};

function loadJSON(key, fallback){
  try{
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  }catch(e){ return fallback; }
}
function saveJSON(key, data){ localStorage.setItem(key, JSON.stringify(data)); }

let students  = loadJSON(LS_KEYS.students, []);
let teachers  = loadJSON(LS_KEYS.teachers, []);
let attendance= loadJSON(LS_KEYS.attendance, []);
let activity  = loadJSON(LS_KEYS.activity, []);
let session   = loadJSON(LS_KEYS.session, null); // {role, id}

function persistAll(){
  saveJSON(LS_KEYS.students, students);
  saveJSON(LS_KEYS.teachers, teachers);
  saveJSON(LS_KEYS.attendance, attendance);
}
function logActivity(msg){
  activity.push({ts: Date.now(), msg});
  if(activity.length > 80) activity = activity.slice(-80);
  saveJSON(LS_KEYS.activity, activity);
}

/* ---------------------------
   Seed (70+ students, 20 teachers)
--------------------------- */
function seedDemoData(){
  students = [];
  teachers = [];
  attendance = [];

  const sections = ["BSDS-1A","BSDS-1B","BSDS-1C"]; // Changed from BSCS to BSDS

  // 70 students
  for(let i=1;i<=70;i++){
    students.push({
      roll: "ds25" + (100 + i),     // ds25101..ds25170
      name: "Student " + i,
      section: sections[i % sections.length]
    });
  }

  // ensure Yasir Ali
  if(!students.some(s => s.roll === "ds251054")){
    students.push({ roll:"ds251054", name:"Yasir Ali", section:"BSDS-1A" });
  }

  // 20 teachers
  for(let i=1;i<=20;i++){
    teachers.push({
      id:"t" + (100+i),             // t101..t120
      name:"Teacher " + i,
      dept:"Computer Science"
    });
  }

  // attendance last 15 days
  const today = new Date();
  for(let d=0; d<15; d++){
    const dt = new Date(today);
    dt.setDate(today.getDate() - d);
    const iso = dt.toISOString().slice(0,10);

    students.forEach(s=>{
      attendance.push({
        date: iso,
        roll: s.roll,
        status: Math.random() > 0.2 ? "P" : "A"
      });
    });
  }

  persistAll();
  logActivity("Demo data loaded: 70+ students & 20 teachers");
}

/* ---------------------------
   Helpers
--------------------------- */
function toISODate(d){
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth()+1).padStart(2,"0");
  const dd = String(d.getDate()).padStart(2,"0");
  return `${yyyy}-${mm}-${dd}`;
}
function escapeHtml(str){
  return String(str).replace(/[&<>"']/g, s => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[s]));
}
function escapeAttr(str){
  return String(str).replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/* ---------------------------
   Login / Session
--------------------------- */
const loginScreen = document.getElementById("loginScreen");
const appShell = document.getElementById("appShell");

const loginRole = document.getElementById("loginRole");
const loginId = document.getElementById("loginId");
const loginIdLabel = document.getElementById("loginIdLabel");
const loginHint = document.getElementById("loginHint");
const loginMsg = document.getElementById("loginMsg");

function updateLoginHints(){
  const role = loginRole.value;
  loginId.value = "";
  loginMsg.textContent = "";
  if(role === "admin"){
    loginIdLabel.textContent = "Admin ID";
    loginId.placeholder = "Enter admin id...";
    loginHint.textContent = "Try: admin";
  }else if(role === "teacher"){
    loginIdLabel.textContent = "Teacher ID";
    loginId.placeholder = "Enter teacher id...";
    loginHint.textContent = "Try: t101 (or any from t101–t120)";
  }else{
    loginIdLabel.textContent = "Student Roll No";
    loginId.placeholder = "Enter your roll no...";
    loginHint.textContent = "Try: ds251054";
  }
}
loginRole.addEventListener("change", updateLoginHints);
updateLoginHints();

document.getElementById("btnSeedAll").addEventListener("click", ()=>{
  seedDemoData();
  loginMsg.textContent = "Demo data loaded. Now login using IDs shown.";
});

document.getElementById("btnLogin").addEventListener("click", ()=>{
  const role = loginRole.value;
  const id = (loginId.value || "").trim();

  if(!id){
    loginMsg.textContent = "Please enter an ID.";
    return;
  }

  if(role === "admin"){
    if(id !== "admin"){ loginMsg.textContent = "Invalid Admin ID. Try: admin"; return; }
  } else if(role === "teacher"){
    if(!teachers.some(t => t.id === id)){
      loginMsg.textContent = "Teacher not found. Load demo data or try: t101";
      return;
    }
  } else {
    if(!students.some(s => s.roll === id)){
      loginMsg.textContent = "Student not found. Load demo data or try: ds251054";
      return;
    }
  }

  session = {role, id};
  saveJSON(LS_KEYS.session, session);
  logActivity(`Logged in as ${role.toUpperCase()} (${id})`);
  bootApp();
});

document.getElementById("btnLogout").addEventListener("click", ()=>{
  if(!confirm("Logout?")) return;
  logActivity(`Logged out: ${session?.role || "?"} (${session?.id || "?"})`);
  session = null;
  localStorage.removeItem(LS_KEYS.session);
  appShell.classList.add("hidden");
  loginScreen.classList.remove("hidden");
});

/* ---------------------------
   Role-based Navigation
--------------------------- */
const navArea = document.getElementById("navArea");
const whoami = document.getElementById("whoami");
const pageTitle = document.getElementById("pageTitle");
const pageSubtitle = document.getElementById("pageSubtitle");
const globalSearch = document.getElementById("globalSearch");

const rolePages = {
  admin: [
    {id:"dashboard", label:"Dashboard", chip:"Overview"},
    {id:"students",  label:"Students",  chip:"Manage"},
    {id:"teachers",  label:"Teachers",  chip:"Manage"},
    {id:"attendance",label:"Attendance",chip:"Mark"},
    {id:"reports",   label:"Reports",   chip:"All"}
  ],
  teacher: [
    {id:"dashboard", label:"Dashboard", chip:"Overview"},
    {id:"attendance",label:"Attendance",chip:"Mark"}
  ],
  student: [
    {id:"dashboard", label:"Dashboard", chip:"Overview"},
    {id:"my",        label:"My Attendance", chip:"View"}
  ]
};

const navIcons = {
  dashboard: `<span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M4 13h7V4H4v9Zm9 7h7V4h-7v16ZM4 20h7v-5H4v5Z" stroke-width="1.7" stroke-linejoin="round"/></svg></span>`,
  students: `<span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`,
  teachers: `<span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M22 12a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v5Z" stroke-width="1.7" stroke-linejoin="round"/><path d="M8 21h8" stroke-width="1.7" stroke-linecap="round"/></svg></span>`,
  attendance: `<span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M8 2v3" stroke-width="1.7" stroke-linecap="round"/><path d="M16 2v3" stroke-width="1.7" stroke-linecap="round"/><path d="M4 6h16" stroke-width="1.7" stroke-linecap="round"/><path d="M6 6v14a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V6" stroke-width="1.7" stroke-linejoin="round"/><path d="M9 14l2 2 4-5" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`,
  reports: `<span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M4 4h16v16H4V4Z" stroke-width="1.7"/><path d="M8 18v-6" stroke-width="1.9" stroke-linecap="round"/><path d="M12 18v-10" stroke-width="1.9" stroke-linecap="round"/><path d="M16 18v-3" stroke-width="1.9" stroke-linecap="round"/></svg></span>`,
  my: `<span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M12 11c2.2 0 4-1.8 4-4s-1.8-4-4-4-4 1.8-4 4 1.8 4 4 4Z" stroke-width="1.7"/><path d="M4 21v-2c0-2.8 3.6-5 8-5s8 2.2 8 5v2" stroke-width="1.7" stroke-linecap="round"/></svg></span>`
};

const subtitles = {
  dashboard: "Overview, charts, and quick insights.",
  students: "Admin: Add, view, and delete students.",
  teachers: "Admin: Add and manage teachers.",
  attendance:"Teacher/Admin: Mark Present/Absent for a selected date.",
  reports: "Admin: Generate attendance reports for any student.",
  my: "Student: View your own attendance record."
};

function buildNav(){
  navArea.innerHTML = "";
  const items = rolePages[session.role] || [];
  items.forEach((item, idx)=>{
    const btn = document.createElement("button");
    btn.dataset.page = item.id;
    btn.innerHTML = `
      <span class="leftpack">
        ${navIcons[item.id] || ""}
        ${item.label}
      </span>
      <span class="chip">${item.chip}</span>
    `;
    if(idx === 0) btn.classList.add("active");
    btn.addEventListener("click", ()=>{
      [...navArea.querySelectorAll("button")].forEach(b=>b.classList.remove("active"));
      btn.classList.add("active");
      showPage(item.id);
    });
    navArea.appendChild(btn);
  });
}

function showPage(page){
  const all = ["dashboard","students","teachers","attendance","reports","my"];
  all.forEach(p=>{
    const el = document.getElementById("page-"+p);
    if(el) el.classList.toggle("hidden", p !== page);
  });
  pageTitle.textContent = page === "my" ? "My Attendance" : (page.charAt(0).toUpperCase()+page.slice(1));
  pageSubtitle.textContent = subtitles[page] || "";
  renderAll();
}

/* ---------------------------
   CRUD: Students / Teachers
--------------------------- */
document.getElementById("btnAddStudent").addEventListener("click", ()=>{
  const roll = document.getElementById("stRoll").value.trim();
  const name = document.getElementById("stName").value.trim();
  const section = document.getElementById("stSection").value.trim();

  if(!roll || !name || !section){ alert("Fill Roll, Name, Section."); return; }
  if(students.some(s => s.roll === roll)){ alert("Roll No already exists."); return; }

  students.push({roll, name, section});
  persistAll();
  logActivity(`Student added: ${roll} — ${name} (${section})`);
  document.getElementById("stRoll").value = "";
  document.getElementById("stName").value = "";
  document.getElementById("stSection").value = "";
  renderAll();
});

document.getElementById("btnResetAll").addEventListener("click", ()=>{
  if(!confirm("This will delete ALL data (students, teachers, attendance). Continue?")) return;
  students = [];
  teachers = [];
  attendance = [];
  activity = [];
  persistAll();
  saveJSON(LS_KEYS.activity, activity);
  logActivity("All data reset");
  renderAll();
});

function deleteStudent(roll){
  if(!confirm("Delete this student?")) return;
  students = students.filter(s => s.roll !== roll);
  attendance = attendance.filter(a => a.roll !== roll);
  persistAll();
  logActivity(`Student deleted: ${roll}`);
  renderAll();
}

document.getElementById("btnAddTeacher").addEventListener("click", ()=>{
  const id = document.getElementById("tcId").value.trim();
  const name = document.getElementById("tcName").value.trim();
  const dept = document.getElementById("tcDept").value.trim();

  if(!id || !name){ alert("Fill Teacher ID and Name."); return; }
  if(teachers.some(t => t.id === id)){ alert("Teacher ID already exists."); return; }

  teachers.push({id, name, dept});
  persistAll();
  logActivity(`Teacher added: ${id} — ${name}`);
  document.getElementById("tcId").value = "";
  document.getElementById("tcName").value = "";
  document.getElementById("tcDept").value = "";
  renderAll();
});

function deleteTeacher(id){
  if(!confirm("Delete this teacher?")) return;
  teachers = teachers.filter(t => t.id !== id);
  persistAll();
  logActivity(`Teacher deleted: ${id}`);
  renderAll();
}

/* ---------------------------
   Attendance
--------------------------- */
const attDate = document.getElementById("attDate");
const attSectionFilter = document.getElementById("attSectionFilter");
const attendanceTbody = document.getElementById("attendanceTbody");
attDate.valueAsDate = new Date();

document.getElementById("btnLoadAttendance").addEventListener("click", renderAttendanceTable);

document.getElementById("btnSaveAttendance").addEventListener("click", ()=>{
  const date = attDate.value;
  if(!date){ alert("Select a date first."); return; }
  const rows = [...attendanceTbody.querySelectorAll("tr")];
  if(rows.length === 0){ alert("No students loaded."); return; }

  rows.forEach(tr=>{
    const roll = tr.dataset.roll;
    const checked = tr.querySelector("input[type=radio]:checked");
    const status = checked ? checked.value : "";
    if(!status) return;

    const idx = attendance.findIndex(a => a.date === date && a.roll === roll);
    if(idx >= 0) attendance[idx].status = status;
    else attendance.push({date, roll, status});
  });

  persistAll();
  logActivity(`Attendance saved for ${date} by ${session.role} (${session.id})`);
  renderAll();
  alert("Attendance saved!");
});

function getStatus(date, roll){
  const rec = attendance.find(a => a.date === date && a.roll === roll);
  return rec ? rec.status : "";
}

function renderAttendanceTable(){
  const date = attDate.value;
  if(!date){
    attendanceTbody.innerHTML = `<tr><td colspan="4" class="muted">Select a date first.</td></tr>`;
    return;
  }
  const sec = attSectionFilter.value.trim().toLowerCase();
  const query = q();

  const list = students
    .slice()
    .sort((a,b)=>a.roll.localeCompare(b.roll))
    .filter(s=>{
      const matchSec = sec ? s.section.toLowerCase() === sec : true;
      const matchQ = query ? (s.roll + " " + s.name + " " + s.section).toLowerCase().includes(query) : true;
      return matchSec && matchQ;
    });

  attendanceTbody.innerHTML = list.map(s=>{
    const cur = getStatus(date, s.roll);
    const pChecked = cur==="P" ? "checked" : "";
    const aChecked = cur==="A" ? "checked" : "";
    return `
      <tr data-roll="${escapeAttr(s.roll)}">
        <td>${escapeHtml(s.roll)}</td>
        <td>${escapeHtml(s.name)}</td>
        <td>${escapeHtml(s.section)}</td>
        <td>
          <label style="display:inline-flex;align-items:center;gap:6px;margin-right:14px">
            <input type="radio" name="att_${escapeAttr(s.roll)}" value="P" ${pChecked}/>
            Present
          </label>
          <label style="display:inline-flex;align-items:center;gap:6px">
            <input type="radio" name="att_${escapeAttr(s.roll)}" value="A" ${aChecked}/>
            Absent
          </label>
        </td>
      </tr>
    `;
  }).join("") || `<tr><td colspan="4" class="muted">No students to show.</td></tr>`;
}

/* ---------------------------
   Reports (Admin)
--------------------------- */
const repStudent = document.getElementById("repStudent");
const repFrom = document.getElementById("repFrom");
const repTo = document.getElementById("repTo");
const reportTbody = document.getElementById("reportTbody");

document.getElementById("btnGenerateReport").addEventListener("click", renderReportAdmin);
document.getElementById("btnClearReport").addEventListener("click", ()=>{
  reportTbody.innerHTML = "";
  setReportSummary("rep",0,0,0);
});

function renderReportAdmin(){
  if(students.length === 0){ alert("Add students first."); return; }
  const roll = repStudent.value;
  const from = repFrom.value;
  const to = repTo.value;
  if(!roll){ alert("Select a student."); return; }
  if(!from || !to){ alert("Select From and To dates."); return; }
  if(from > to){ alert("From date must be <= To date."); return; }

  const items = attendance
    .filter(a => a.roll === roll && a.date >= from && a.date <= to)
    .sort((a,b)=> a.date.localeCompare(b.date));

  reportTbody.innerHTML = items.map(it=>`
    <tr><td>${it.date}</td><td>${it.status==="P"?"Present":"Absent"}</td></tr>
  `).join("") || `<tr><td colspan="2" class="muted">No records for selected range.</td></tr>`;

  const total = items.length;
  const p = items.filter(i=>i.status==="P").length;
  const a = items.filter(i=>i.status==="A").length;
  setReportSummary("rep", total, p, a);
}

function setReportSummary(prefix,total,p,a){
  document.getElementById(prefix+"Total").textContent = total;
  document.getElementById(prefix+"Presents").textContent = p;
  document.getElementById(prefix+"Absents").textContent = a;
  const pct = total ? Math.round((p/total)*100) : 0;
  document.getElementById(prefix+"Pct").textContent = pct + "%";
}

/* ---------------------------
   My Attendance (Student)
--------------------------- */
const myInfo = document.getElementById("myInfo");
const myFrom = document.getElementById("myFrom");
const myTo = document.getElementById("myTo");
const myTbody = document.getElementById("myTbody");

document.getElementById("btnGenerateMy").addEventListener("click", renderMyAttendance);
document.getElementById("btnClearMy").addEventListener("click", ()=>{
  myTbody.innerHTML = "";
  setReportSummary("my",0,0,0);
});

function renderMyAttendance(){
  const roll = session.id;
  const from = myFrom.value;
  const to = myTo.value;
  if(!from || !to){ alert("Select From and To dates."); return; }
  if(from > to){ alert("From date must be <= To date."); return; }

  const items = attendance
    .filter(a => a.roll === roll && a.date >= from && a.date <= to)
    .sort((a,b)=> a.date.localeCompare(b.date));

  myTbody.innerHTML = items.map(it=>`
    <tr><td>${it.date}</td><td>${it.status==="P"?"Present":"Absent"}</td></tr>
  `).join("") || `<tr><td colspan="2" class="muted">No records for selected range.</td></tr>`;

  const total = items.length;
  const p = items.filter(i=>i.status==="P").length;
  const a = items.filter(i=>i.status==="A").length;
  setReportSummary("my", total, p, a);
}

/* ---------------------------
   Render Tables + Search
--------------------------- */
const studentsTbody = document.getElementById("studentsTbody");
const teachersTbody = document.getElementById("teachersTbody");

function q(){ return (globalSearch.value || "").trim().toLowerCase(); }
globalSearch.addEventListener("input", ()=>{
  renderStudentsTable();
  renderAttendanceTable();
});

function renderStudentsTable(){
  if(!studentsTbody) return;
  const query = q();
  const list = students
    .slice()
    .sort((a,b)=>a.roll.localeCompare(b.roll))
    .filter(s=>{
      if(!query) return true;
      return (s.roll+" "+s.name+" "+s.section).toLowerCase().includes(query);
    });

  studentsTbody.innerHTML = list.map(s=>`
    <tr>
      <td>${escapeHtml(s.roll)}</td>
      <td>${escapeHtml(s.name)}</td>
      <td>${escapeHtml(s.section)}</td>
      <td>
        <div class="actions">
          <button class="btn danger" onclick="deleteStudent('${escapeAttr(s.roll)}')">Delete</button>
        </div>
      </td>
    </tr>
  `).join("") || `<tr><td colspan="4" class="muted">No students found.</td></tr>`;

  if(repStudent){
    repStudent.innerHTML = students
      .slice()
      .sort((a,b)=>a.roll.localeCompare(b.roll))
      .map(s=>`<option value="${escapeAttr(s.roll)}">${escapeHtml(s.roll)} — ${escapeHtml(s.name)} (${escapeHtml(s.section)})</option>`)
      .join("");
  }

  const today = toISODate(new Date());
  if(repTo && !repTo.value) repTo.value = today;
  if(repFrom && !repFrom.value){
    const d = new Date(); d.setDate(d.getDate()-7);
    repFrom.value = toISODate(d);
  }
}

function renderTeachersTable(){
  if(!teachersTbody) return;
  const list = teachers.slice().sort((a,b)=>a.id.localeCompare(b.id));
  teachersTbody.innerHTML = list.map(t=>`
    <tr>
      <td>${escapeHtml(t.id)}</td>
      <td>${escapeHtml(t.name)}</td>
      <td>${escapeHtml(t.dept || "-")}</td>
      <td>
        <div class="actions">
          <button class="btn danger" onclick="deleteTeacher('${escapeAttr(t.id)}')">Delete</button>
        </div>
      </td>
    </tr>
  `).join("") || `<tr><td colspan="4" class="muted">No teachers found.</td></tr>`;
}

/* ---------------------------
   Export
--------------------------- */
document.getElementById("btnExport").addEventListener("click", ()=>{
  const blob = new Blob([JSON.stringify({students, teachers, attendance, activity}, null, 2)], {type:"application/json"});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "sams-export.json";
  a.click();
  URL.revokeObjectURL(a.href);
});

/* ---------------------------
   Dashboard Charts + Widgets
--------------------------- */
const dashChipRole = document.getElementById("dashChipRole");
const avatarInitials = document.getElementById("avatarInitials");
const profileName = document.getElementById("profileName");
const profileRole = document.getElementById("profileRole");
const profileMini = document.getElementById("profileMini");

const lineMeta = document.getElementById("lineMeta");
const barMeta = document.getElementById("barMeta");
const donutMeta = document.getElementById("donutMeta");

const topStudentsTbody = document.getElementById("topStudentsTbody");
const todoList = document.getElementById("todoList");

function renderDashboard(){
  // top stats
  document.getElementById("statTotalStudents").textContent = students.length;

  const today = toISODate(new Date());
  const todays = attendance.filter(a => a.date === today);
  const present = todays.filter(a=>a.status==="P").length;
  const absent = todays.filter(a=>a.status==="A").length;
  const pct = (present+absent) ? Math.round((present/(present+absent))*100) : 0;

  document.getElementById("statTodayPresent").textContent = present;
  document.getElementById("statTodayAbsent").textContent = absent;
  document.getElementById("statTodayPct").textContent = pct + "%";

  // role chip
  dashChipRole.textContent = session ? session.role.toUpperCase() : "—";

  // activity
  const recent = activity.slice(-6).reverse();
  document.getElementById("recentActivity").innerHTML =
    recent.length
      ? recent.map(x=>`• ${new Date(x.ts).toLocaleString()} — ${escapeHtml(x.msg)}`).join("<br>")
      : "No activity yet.";

  // profile block
  const prof = getProfile();
  profileName.textContent = prof.name;
  profileRole.textContent = prof.roleText;
  profileMini.textContent = prof.meta;
  avatarInitials.textContent = prof.initials;

  // tasks (role-based)
  renderTasks();

  // charts
  renderChartsAndInsights();
  renderTopStudents();
}

function getProfile(){
  if(!session) return {name:"—", roleText:"—", meta:"—", initials:"--"};

  if(session.role === "admin"){
    return {
      name: "Admin",
      roleText: "System Administrator",
      meta: `${students.length} students • ${teachers.length} teachers`,
      initials: "AD"
    };
  }
  if(session.role === "teacher"){
    const t = teachers.find(x=>x.id===session.id);
    const nm = t ? t.name : `Teacher (${session.id})`;
    return {
      name: nm,
      roleText: "Teacher",
      meta: `ID: ${session.id} • Dept: ${(t && t.dept) ? t.dept : "—"}`,
      initials: initialsFromName(nm)
    };
  }
  const s = students.find(x=>x.roll===session.id);
  const nm = s ? s.name : `Student (${session.id})`;
  return {
    name: nm,
    roleText: "Student",
    meta: s ? `Roll: ${s.roll} • ${s.section}` : `Roll: ${session.id}`,
    initials: initialsFromName(nm)
  };
}

function initialsFromName(name){
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  const a = (parts[0]||"").slice(0,1).toUpperCase();
  const b = (parts[1]||parts[0]||"").slice(0,1).toUpperCase();
  return (a+b) || "--";
}

function renderTasks(){
  const items = [];
  if(session.role === "admin"){
    items.push({t:"Review today’s attendance summary", tag:"Admin"});
    items.push({t:"Add new teacher records (if needed)", tag:"Management"});
    items.push({t:"Export report for supervisor", tag:"Reports"});
  } else if(session.role === "teacher"){
    items.push({t:"Mark attendance for BSDS sections", tag:"Attendance"}); // Changed from BSCS to BSDS
    items.push({t:"Review absent students list", tag:"Follow-up"});
    items.push({t:"Save and verify attendance", tag:"Quality Check"});
  } else {
    items.push({t:"Check your attendance percentage", tag:"Student"});
    items.push({t:"Submit assignment (if applicable)", tag:"Reminder"});
    items.push({t:"Verify today’s status", tag:"Check"});
  }

  todoList.innerHTML = items.map((x,i)=>`
    <div class="todo-item">
      <input type="checkbox" ${i===2 ? "checked" : ""}/>
      <div class="tmain">
        <div style="font-weight:900">${escapeHtml(x.t)}</div>
        <div class="tag">${escapeHtml(x.tag)}</div>
      </div>
    </div>
  `).join("");
}

function renderChartsAndInsights(){
  const lastNDays = 15;
  const days = [];
  const today = new Date();
  for(let i=lastNDays-1;i>=0;i--){
    const d = new Date(today);
    d.setDate(today.getDate()-i);
    days.push(toISODate(d));
  }

  // Attendance counts per day (P/A)
  const dayPresent = [];
  const dayAbsent = [];
  days.forEach(ds=>{
    const recs = attendance.filter(a=>a.date===ds);
    dayPresent.push(recs.filter(r=>r.status==="P").length);
    dayAbsent.push(recs.filter(r=>r.status==="A").length);
  });

  // Line chart: present per day (and absent as faint)
  drawLineChart("chartLine", days, dayPresent, dayAbsent);
  const avgP = avg(dayPresent);
  const avgA = avg(dayAbsent);
  lineMeta.textContent = `Average per day — Present: ${avgP} • Absent: ${avgA}`;

  // Bar chart by section for TODAY
  const secMap = {};
  students.forEach(s=>{
    if(!secMap[s.section]) secMap[s.section] = {P:0,A:0};
  });
  const todayISO = toISODate(new Date());
  const todayRecs = attendance.filter(a=>a.date===todayISO);
  todayRecs.forEach(r=>{
    const st = students.find(s=>s.roll===r.roll);
    if(!st) return;
    if(!secMap[st.section]) secMap[st.section] = {P:0,A:0};
    if(r.status==="P") secMap[st.section].P++;
    if(r.status==="A") secMap[st.section].A++;
  });
  const secLabels = Object.keys(secMap).sort();
  const secP = secLabels.map(k=>secMap[k].P);
  const secA = secLabels.map(k=>secMap[k].A);

  drawBarChart("chartBar", secLabels, secP, secA);
  barMeta.textContent = `Sections today — ${secLabels.join(" • ")}`;

  // Donut chart: Today P vs A
  drawDonut("chartDonut", dayPresent[dayPresent.length-1], dayAbsent[dayAbsent.length-1]);
  const tot = (dayPresent[dayPresent.length-1] + dayAbsent[dayAbsent.length-1]) || 0;
  donutMeta.textContent = tot ? `Today total marked: ${tot} • Present: ${Math.round((dayPresent[dayPresent.length-1]/tot)*100)}%` : `No attendance marked today.`;
}

function avg(arr){
  if(!arr.length) return 0;
  const s = arr.reduce((a,b)=>a+b,0);
  return Math.round(s/arr.length);
}

function renderTopStudents(){
  // Attendance % per student over last 15 days
  const lastNDays = 15;
  const today = new Date();
  const start = new Date(today);
  start.setDate(today.getDate()-(lastNDays-1));
  const startISO = toISODate(start);
  const endISO = toISODate(today);

  const stats = students.map(s=>{
    const recs = attendance.filter(a => a.roll===s.roll && a.date>=startISO && a.date<=endISO);
    const total = recs.length;
    const p = recs.filter(x=>x.status==="P").length;
    const pct = total ? Math.round((p/total)*100) : 0;
    return {roll:s.roll, name:s.name, section:s.section, pct, total};
  });

  stats.sort((a,b)=> b.pct - a.pct || b.total - a.total);
  const top = stats.slice(0,6);

  topStudentsTbody.innerHTML = top.map((x,i)=>`
    <tr>
      <td>${i+1}</td>
      <td><b>${escapeHtml(x.name)}</b><div class="muted">${escapeHtml(x.roll)}</div></td>
      <td>${escapeHtml(x.section)}</td>
      <td><b>${x.pct}%</b><div class="muted">${x.total} days</div></td>
    </tr>
  `).join("") || `<tr><td colspan="4" class="muted">No data</td></tr>`;
}

/* ---------------------------
   Simple Canvas Charts (no libs)
--------------------------- */
function getCanvas(id){
  const c = document.getElementById(id);
  if(!c) return null;
  // crisp lines on high-DPI
  const dpr = window.devicePixelRatio || 1;
  const rect = c.getBoundingClientRect();
  const w = Math.max(320, Math.floor(rect.width));
  const h = Math.max(220, Math.floor(rect.height));
  c.width = Math.floor(w * dpr);
  c.height = Math.floor(h * dpr);
  const ctx = c.getContext("2d");
  ctx.setTransform(dpr,0,0,dpr,0,0);
  return {c, ctx, w, h};
}

function drawLineChart(canvasId, labels, seriesA, seriesB){
  const pack = getCanvas(canvasId);
  if(!pack) return;
  const {ctx,w,h} = pack;

  ctx.clearRect(0,0,w,h);

  const padL = 44, padR = 16, padT = 16, padB = 32;
  const iw = w - padL - padR;
  const ih = h - padT - padB;

  const maxV = Math.max(1, ...seriesA, ...seriesB);
  const minV = 0;

  // grid
  ctx.strokeStyle = "#e5e7eb";
  ctx.lineWidth = 1;
  for(let i=0;i<=4;i++){
    const y = padT + (ih*(i/4));
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL+iw, y);
    ctx.stroke();
  }

  // y labels
  ctx.fillStyle = "#6b7280";
  ctx.font = "12px Inter, system-ui";
  for(let i=0;i<=4;i++){
    const v = Math.round(maxV - (maxV*(i/4)));
    const y = padT + (ih*(i/4));
    ctx.fillText(String(v), 8, y+4);
  }

  function xAt(i){ return padL + (iw * (i/(labels.length-1 || 1))); }
  function yAt(v){ return padT + ih - ((v-minV)/(maxV-minV || 1))*ih; }

  // seriesB faint (absent)
  ctx.strokeStyle = "rgba(239,68,68,.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  seriesB.forEach((v,i)=>{
    const x = xAt(i), y = yAt(v);
    if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
  });
  ctx.stroke();

  // seriesA main (present)
  ctx.strokeStyle = "rgba(59,130,246,.95)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  seriesA.forEach((v,i)=>{
    const x = xAt(i), y = yAt(v);
    if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
  });
  ctx.stroke();

  // points
  ctx.fillStyle = "rgba(59,130,246,1)";
  seriesA.forEach((v,i)=>{
    if(i === labels.length-1 || i===0 || i%4===0){
      const x=xAt(i), y=yAt(v);
      ctx.beginPath();
      ctx.arc(x,y,4,0,Math.PI*2);
      ctx.fill();
    }
  });

  // x labels (few)
  ctx.fillStyle = "#6b7280";
  ctx.font = "11px Inter, system-ui";
  for(let i=0;i<labels.length;i++){
    if(i===0 || i===labels.length-1 || i%5===0){
      const x = xAt(i);
      const t = labels[i].slice(5); // MM-DD
      ctx.fillText(t, x-14, padT+ih+22);
    }
  }

  // legend
  ctx.fillStyle = "rgba(59,130,246,.95)";
  ctx.fillRect(padL, 8, 10, 10);
  ctx.fillStyle = "#111827";
  ctx.font = "12px Inter, system-ui";
  ctx.fillText("Present", padL+16, 17);

  ctx.fillStyle = "rgba(239,68,68,.45)";
  ctx.fillRect(padL+92, 8, 10, 10);
  ctx.fillStyle = "#111827";
  ctx.fillText("Absent", padL+108, 17);
}

function drawBarChart(canvasId, labels, presentArr, absentArr){
  const pack = getCanvas(canvasId);
  if(!pack) return;
  const {ctx,w,h} = pack;

  ctx.clearRect(0,0,w,h);

  const padL = 44, padR = 16, padT = 16, padB = 38;
  const iw = w - padL - padR;
  const ih = h - padT - padB;

  const maxV = Math.max(1, ...presentArr.map((v,i)=>v+absentArr[i]));

  // grid
  ctx.strokeStyle = "#e5e7eb";
  ctx.lineWidth = 1;
  for(let i=0;i<=4;i++){
    const y = padT + (ih*(i/4));
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL+iw, y);
    ctx.stroke();
  }

  // y labels
  ctx.fillStyle = "#6b7280";
  ctx.font = "12px Inter, system-ui";
  for(let i=0;i<=4;i++){
    const v = Math.round(maxV - (maxV*(i/4)));
    const y = padT + (ih*(i/4));
    ctx.fillText(String(v), 8, y+4);
  }

  const n = labels.length;
  const groupW = iw / Math.max(1,n);
  const barW = Math.min(44, groupW * 0.55);

  function yAt(v){ return padT + ih - (v/maxV)*ih; }

  for(let i=0;i<n;i++){
    const x0 = padL + i*groupW + (groupW-barW)/2;

    const p = presentArr[i] || 0;
    const a = absentArr[i] || 0;

    // stacked: present (blue) bottom, absent (red) top
    const yP = yAt(p);
    const yA = yAt(p+a);

    // present
    ctx.fillStyle = "rgba(59,130,246,.85)";
    ctx.fillRect(x0, yP, barW, (padT+ih - yP));

    // absent stack
    ctx.fillStyle = "rgba(239,68,68,.55)";
    ctx.fillRect(x0, yA, barW, (yP - yA));

    // rounded top effect (simple)
    ctx.strokeStyle = "rgba(0,0,0,.04)";
    ctx.strokeRect(x0, yA, barW, (padT+ih - yA));

    // labels
    ctx.fillStyle = "#6b7280";
    ctx.font = "11px Inter, system-ui";
    const label = labels[i].replace("BSDS-",""); // shorter
    ctx.fillText(label, x0-2, padT+ih+24);
  }

  // legend
  ctx.fillStyle = "rgba(59,130,246,.85)";
  ctx.fillRect(padL, 8, 10, 10);
  ctx.fillStyle = "#111827";
  ctx.font = "12px Inter, system-ui";
  ctx.fillText("Present", padL+16, 17);

  ctx.fillStyle = "rgba(239,68,68,.55)";
  ctx.fillRect(padL+92, 8, 10, 10);
  ctx.fillStyle = "#111827";
  ctx.fillText("Absent", padL+108, 17);
}

function drawDonut(canvasId, present, absent){
  const pack = getCanvas(canvasId);
  if(!pack) return;
  const {ctx,w,h} = pack;

  ctx.clearRect(0,0,w,h);

  const cx = w/2;
  const cy = h/2;
  const r = Math.min(w,h) * 0.33;
  const thickness = Math.max(14, Math.floor(r*0.35));

  const total = Math.max(1, present + absent);
  const pAng = (present/total) * Math.PI * 2;
  const start = -Math.PI/2;

  // background ring
  ctx.strokeStyle = "#e5e7eb";
  ctx.lineWidth = thickness;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI*2);
  ctx.stroke();

  // present arc
  ctx.strokeStyle = "rgba(34,197,94,.95)";
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx, cy, r, start, start + pAng);
  ctx.stroke();

  // absent arc
  ctx.strokeStyle = "rgba(239,68,68,.85)";
  ctx.beginPath();
  ctx.arc(cx, cy, r, start + pAng, start + Math.PI*2);
  ctx.stroke();

  // center text
  ctx.fillStyle = "#111827";
  ctx.font = "900 26px Inter, system-ui";
  const pct = Math.round((present/total)*100);
  ctx.fillText(`${pct}%`, cx - 26, cy+10);

  ctx.fillStyle = "#6b7280";
  ctx.font = "12px Inter, system-ui";
  ctx.fillText("Present", cx - 22, cy+34);

  // mini legend
  ctx.fillStyle = "rgba(34,197,94,.95)";
  ctx.fillRect(18, 18, 10, 10);
  ctx.fillStyle = "#111827";
  ctx.font = "12px Inter, system-ui";
  ctx.fillText(`Present: ${present}`, 34, 28);

  ctx.fillStyle = "rgba(239,68,68,.85)";
  ctx.fillRect(18, 38, 10, 10);
  ctx.fillStyle = "#111827";
  ctx.fillText(`Absent: ${absent}`, 34, 48);
}

/* ---------------------------
   Boot App
--------------------------- */
function bootApp(){
  loginScreen.classList.add("hidden");
  appShell.classList.remove("hidden");

  buildNav();

  if(session.role === "admin"){
    whoami.textContent = "Admin (admin)";
  } else if(session.role === "teacher"){
    const t = teachers.find(x=>x.id===session.id);
    whoami.textContent = `Teacher (${session.id}) — ${t ? t.name : ""}`.trim();
  } else {
    const s = students.find(x=>x.roll===session.id);
    whoami.textContent = `Student (${session.id}) — ${s ? s.name : ""}`.trim();
  }

  if(session.role === "student"){
    const s = students.find(x=>x.roll===session.id);
    myInfo.textContent = s
      ? `Name: ${s.name} | Roll No: ${s.roll} | Section: ${s.section}`
      : `Roll No: ${session.id}`;

    const today = toISODate(new Date());
    myTo.value = today;
    const d = new Date(); d.setDate(d.getDate()-14);
    myFrom.value = toISODate(d);
  }

  attDate.valueAsDate = new Date();
  const firstPage = rolePages[session.role][0].id;
  showPage(firstPage);
  renderAll();
}

function renderAll(){
  // only render dashboard widgets when dashboard exists
  renderDashboard();
  renderStudentsTable();
  renderTeachersTable();
  renderAttendanceTable();
}

/* expose delete for inline onclick */
window.deleteStudent = deleteStudent;
window.deleteTeacher = deleteTeacher;

/* ---------------------------
   Auto-Detect Preview Mode
--------------------------- */
function isPreviewMode() {
  // Check if we're in a preview environment
  const url = window.location.href;
  const isLocalFile = url.startsWith('file://');
  const hasPreviewParam = url.includes('preview=true') || url.includes('Preview=true');
  const isCodeSandbox = url.includes('codesandbox.io');
  const isStackblitz = url.includes('stackblitz.com');
  
  // If any of these conditions are true, treat as preview
  return isLocalFile || hasPreviewParam || isCodeSandbox || isStackblitz;
}


(function init(){
  // Force start with login screen when opening fresh
  // Don't auto-restore session on page load
  loginScreen.classList.remove("hidden");
  appShell.classList.add("hidden");
  
  // Only show login screen, don't try to auto-login
  // This ensures when user opens file or preview, they always see login
  
  // Still load demo data if needed
  if(students.length < 70 || teachers.length < 20){
    seedDemoData();
  }
})();