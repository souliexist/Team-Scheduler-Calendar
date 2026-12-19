
/* TEAM CALENDAR MAIN FUNCTIONS */

// shortcuts for finding elements and creating unique IDs
const $ = id => document.getElementById(id);
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
// lists of months and available color
const months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const colors = ["#ffffff","#ffcccc","#ffd9b3","#fff0b3","#ffffcc","#d9f2d9","#b3e6e6","#cce5ff","#ccccff","#e6ccff","#ffccff","#eeeeee"];
const NO_COLOR = "none";
const NOTE_LIMIT = 500;

let data = JSON.parse(localStorage.getItem("teamCalendar") || '{"categories":[],"days":{}}');
let date = new Date();
let dragged = null;

// save calendar data in browser
function save() {
    localStorage.setItem("teamCalendar", JSON.stringify(data));
}

// find or create a day if it doesn't exist
function day(key) {
    if (!data.days[key]) data.days[key] = {notes:"",background:"#ffffff",slots:[[],[]]};
    let d = data.days[key];
    if (!Array.isArray(d.slots)) d.slots = [[],[]];
    while (d.slots.length < 2) d.slots.push([]);
    d.slots = d.slots.map(s => Array.isArray(s) ? s : s ? [s] : []);
    return d;
}

// find a subject using unique ID
function subject(id) {
    for (const c of data.categories) {
        const s = c.subjects.find(x => x.id === id);
        if (s) return s;
    }
    return null;
}

// ensures entered text by user is safeto display
function safe(s) {
    return String(s ?? "").replace(/[&<>"']/g, c => ({
        "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
    })[c]);
}

// opens and closes popups

function modal(html) {
    $("modalContent").innerHTML = html;
    $("modalOverlay").classList.remove("hidden");
}

function closeModal() {
    $("modalOverlay").classList.add("hidden");
}

$("modalOverlay").addEventListener("click", e => {
    if (e.target === $("modalOverlay")) closeModal();
});

document.addEventListener("keydown", e => {
    if (e.key === "Escape") closeModal();
});


// add, rename, and delete categories

function addCategory() {
    modal(`<h2>New Category</h2>
        <input id="categoryName" maxlength="35" placeholder="Category name">
        <div class="actions"><button id="confirm">Create</button><button id="cancel">Cancel</button></div>`);
    $("confirm").onclick = () => {
        const name = $("categoryName").value.trim();
        if (!name) return alert("Enter a name.");
        data.categories.push({id:uid(),name,collapsed:false,subjects:[]});
        save(); render(); closeModal();
    };
    $("cancel").onclick = closeModal;
    $("categoryName").focus();
}

function categoryMenu(e, c) {
    e.preventDefault();
    modal(`<h2>${safe(c.name)}</h2>
        <div class="actions vertical">
        <button id="addSubject">Add Subject</button>
        <button id="rename">Edit Name</button>
        <button id="delete" class="danger">Delete Category</button>
        <button id="cancel">Close</button></div>`);
    $("addSubject").onclick = () => addSubject(c);
    $("rename").onclick = () => renameCategory(c);
    $("delete").onclick = () => {
        if (!confirm("Delete this category and its subjects?")) return;
        const ids = c.subjects.map(s => s.id);
        data.categories = data.categories.filter(x => x.id !== c.id);
        Object.values(data.days).forEach(d => d.slots.forEach(slot => {
            d.slots[slot === d.slots[0] ? 0 : 1] = slot.filter(id => !ids.includes(id));
        }));
        save(); render(); closeModal();
    };
    $("cancel").onclick = closeModal;
}

function renameCategory(c) {
    modal(`<h2>Rename Category</h2>
        <input id="newName" maxlength="35" value="${safe(c.name)}">
        <div class="actions"><button id="confirm">Save</button><button id="cancel">Cancel</button></div>`);
    $("confirm").onclick = () => {
        const n = $("newName").value.trim();
        if (!n) return;
        c.name = n; save(); render(); closeModal();
    };
    $("cancel").onclick = closeModal;
}

// add, rename, and delete subjects

function addSubject(c) {
    modal(`<h2>Add Subject</h2>
        <input id="subjectName" maxlength="50" placeholder="Doctor or subject name">
        <div class="actions"><button id="confirm">Add</button><button id="cancel">Cancel</button></div>`);
    $("confirm").onclick = () => {
        const n = $("subjectName").value.trim();
        if (!n) return;
        c.subjects.push({id:uid(),name:n,color:NO_COLOR});
        save(); render(); closeModal();
    };
    $("cancel").onclick = closeModal;
}

function subjectMenu(e, s) {
    e.preventDefault();
    e.stopPropagation();
    modal(`<h2>${safe(s.name)}</h2>
        <p>Choose a subject color:</p>
        <div class="colors">
        ${colors.map(c => `<button class="color" data-color="${c}" style="background:${c}"></button>`).join("")}
        <button class="color no-color" data-color="none" title="Remove color">╱</button>
        </div>
        <div class="actions vertical">
        <button id="rename">Edit Subject Name</button>
        <button id="delete" class="danger">Delete Subject</button>
        <button id="cancel">Close</button></div>`);
    document.querySelectorAll("[data-color]").forEach(b => b.onclick = () => {
        s.color = b.dataset.color; save(); render(); closeModal();
    });
    $("rename").onclick = () => renameSubject(s);
    $("delete").onclick = () => {
        if (!confirm("Delete this subject everywhere?")) return;
        data.categories.forEach(c => c.subjects = c.subjects.filter(x => x.id !== s.id));
        Object.values(data.days).forEach(d => d.slots.forEach(slot => {
            for (let i=slot.length-1;i>=0;i--) if(slot[i]===s.id) slot.splice(i,1);
        }));
        save(); render(); closeModal();
    };
    $("cancel").onclick = closeModal;
}

// displays categories and subjects in sidebar (left side)
function renameSubject(s) {
    modal(`<h2>Rename Subject</h2>
        <input id="newName" maxlength="50" value="${safe(s.name)}">
        <div class="actions"><button id="confirm">Save</button><button id="cancel">Cancel</button></div>`);
    $("confirm").onclick = () => {
        const n = $("newName").value.trim();
        if (!n) return;
        s.name=n; save(); render(); closeModal();
    };
    $("cancel").onclick = closeModal;
}

// show sidebar
function renderSidebar() {
    const list = $("categoryList");
    list.innerHTML = "";
    data.categories.forEach(c => {
        const box = document.createElement("section");
        box.className = "category";
        const head = document.createElement("div");
        head.className = "category-header";
        head.innerHTML = `<span>${safe(c.name)}</span><b>${c.collapsed ? "▶" : "▼"}</b>`;
        head.onclick = () => {c.collapsed=!c.collapsed;save();renderSidebar();};
        head.oncontextmenu = e => categoryMenu(e,c);
        box.append(head);
        if (!c.collapsed) {
            const list = document.createElement("div");
            list.className = "subject-list";
            c.subjects.forEach(s => {
                const item = document.createElement("div");
                item.className = "subject" + (s.color===NO_COLOR ? " no-color" : "");
                item.textContent=s.name;
                if(s.color!==NO_COLOR) item.style.background=s.color;
                item.draggable=true;
                item.oncontextmenu=e=>subjectMenu(e,s);
                item.ondragstart=e=>{
                    dragged={id:s.id,source:null};
                    e.dataTransfer.setData("text/plain",s.id);
                    e.dataTransfer.effectAllowed="copy";
                };
                list.append(item);
            });
            box.append(list);
        }
        box.oncontextmenu = e => {
            if(e.target===box) categoryMenu(e,c);
        };
        $("categoryList").append(box);
    });
}

$("sidebar").addEventListener("contextmenu", e => {
    if (!e.target.closest(".category")) {
        e.preventDefault();
        addCategory();
    }
});

// refresh and update calendar and sidebar
function render() {
    renderSidebar();
    renderCalendar();
}

// draws calendar and information in calendar
function renderCalendar() {
    $("monthSelect").value = date.getMonth();
    $("yearSelect").value = date.getFullYear();

    const grid = $("calendarGrid");
    grid.innerHTML = "";

    const year = date.getFullYear();
    const month = date.getMonth();
    const offset = new Date(year, month, 1).getDay();
    const count = new Date(year, month + 1, 0).getDate();

    for (let i = 0; i < 42; i++) {
        const n = i - offset + 1;
        const cell = document.createElement("div");
        cell.className = "calendar-day";

        if (n < 1 || n > count) {
            cell.classList.add("empty");
            grid.append(cell);
            continue;
        }

        const key = `${year}-${String(month+1).padStart(2,"0")}-${String(n).padStart(2,"0")}`;
        const d = day(key);

        cell.style.background = d.background;

        const number = document.createElement("div");
        number.className = "day-number";
        number.textContent = n;

        const layout = document.createElement("div");
        layout.className = "day-layout";

        // left side: notes
        const notes = document.createElement("div");
        notes.className = "day-notes";
        notes.textContent = d.notes;

        // right side: subject boxes (subject box 1, subject box 2)
        const subjects = document.createElement("div");
        subjects.className = "day-subjects";

        const used = d.slots.map((slot, index) => ({
            slot,
            index
        })).filter(x => x.slot.length > 0);

        used.forEach((box, i) => {
            const section = document.createElement("div");
            section.className = "day-subject-box";

            if (used.length === 2 && i === 1) {
                section.classList.add("second-box");
            }

            box.slot.forEach(id => {
                const s = subject(id);
                if (!s) return;

                const item = document.createElement("div");
                item.className = "day-subject";
                item.textContent = s.name;

                if (s.color === NO_COLOR) {
                    item.classList.add("no-color");
                } else {
                    item.style.background = s.color;
                }

                section.append(item);
            });

            subjects.append(section);
        });

        cell.innerHTML = "";

        cell.appendChild(number);

        const split = document.createElement("div");
        split.className = "day-split";

        const left = document.createElement("div");
        left.className = "day-left";
        left.textContent = d.notes;

        const right = document.createElement("div");
        right.className = "day-right";

        used.forEach((box, i) => {
            const section = document.createElement("div");
            section.className = "day-box";

            if (used.length === 2) {
                section.classList.add("half-box");
            }

            box.slot.forEach(id => {
                const s = subject(id);
                if (!s) return;

                const item = document.createElement("div");
                item.className = "day-subject";
                item.textContent = s.name;

                if (s.color === NO_COLOR) {
                    item.classList.add("no-color");
                } else {
                    item.style.background = s.color;
                }

                section.appendChild(item);
            });

            right.appendChild(section);
        });

        split.append(left, right);
        cell.appendChild(split);

        cell.oncontextmenu = e => {
            e.preventDefault();
            openDay(key);
        };

        cell.ondragover = e => {
            e.preventDefault();
            cell.classList.add("drag-over");
        };

        cell.ondragleave = () => cell.classList.remove("drag-over");

        cell.ondrop = e => {
            e.preventDefault();
            cell.classList.remove("drag-over");

            const id = e.dataTransfer.getData("text/plain");
            if (!subject(id)) return;

            d.slots[0].push(id);
            save();
            renderCalendar();
        };

        grid.append(cell);
    }
}

// adds all months to month selection menu
months.forEach((m,i)=>{
    const o=document.createElement("option");
    o.value=i;o.textContent=m;$("monthSelect").append(o);
});

// adds available years to year selection menu
function years() {
    $("yearSelect").innerHTML="";
    for(let y=date.getFullYear()-10;y<=date.getFullYear()+20;y++){
        const o=document.createElement("option");
        o.value=y;o.textContent=y;$("yearSelect").append(o);
    }
}
years();

// changes displayed month or year
$("monthSelect").onchange=()=>{date.setMonth(+$("monthSelect").value);renderCalendar();};
$("yearSelect").onchange=()=>{date.setFullYear(+$("yearSelect").value);renderCalendar();};
$("previousMonth").onclick=()=>{date.setMonth(date.getMonth()-1);years();renderCalendar();};
$("nextMonth").onclick=()=>{date.setMonth(date.getMonth()+1);years();renderCalendar();};

// day editor

// opens a day to edit notes, background color, and subjects
function openDay(key) {
    const d=day(key);
    const [y,m,n]=key.split("-");
    modal(`<h2>${months[+m-1]} ${+n}, ${y}</h2>
        <div class="day-editor">
        <section class="notes-panel">
        <h3>Daily Notes</h3>
        <textarea id="notes" maxlength="${NOTE_LIMIT}">${safe(d.notes)}</textarea>
        <small id="counter"></small>
        <h3>Day Background</h3>
        <div class="colors">${colors.map(c=>`<button class="color" data-bg="${c}" style="background:${c}"></button>`).join("")}</div>
        </section>
        <section class="subjects-panel">
        <h3>Subject Box 1</h3><div class="day-slot" id="slot0"></div>
        <h3>Subject Box 2</h3><div class="day-slot" id="slot1"></div>
        </section></div>
        <div class="actions"><button id="saveDay">Save</button><button id="closeDay">Close</button></div>`);
    const notes=$("notes"), counter=$("counter");
    counter.textContent=`${d.notes.length}/${NOTE_LIMIT}`;
    notes.oninput = () => {
        if (notes.value.length > NOTE_LIMIT) {
            notes.value = notes.value.slice(0, NOTE_LIMIT);
        }

        counter.textContent =
            `${notes.value.length}/${NOTE_LIMIT}`;
    };

    // changes background color of selected day
    document.querySelectorAll("[data-bg]").forEach(b=>b.onclick=()=>{
        d.background=b.dataset.bg;save();renderCalendar();
    });

    // displays and manages subjects in both boxes
    function renderSlots() {
        [0,1].forEach(i=>{
            const el=$("slot"+i);
            el.innerHTML="";
            d.slots[i].forEach((id,index)=>{
                const s=subject(id);if(!s)return;
                const item=document.createElement("div");
                item.className="slot-subject"+(s.color===NO_COLOR?" no-color":"");
                if(s.color!==NO_COLOR)item.style.background=s.color;
                const name=document.createElement("span");
                name.textContent=s.name;
                const remove=document.createElement("button");
                remove.textContent="×";
                remove.onclick=()=>{d.slots[i].splice(index,1);save();renderSlots();renderCalendar();};
                item.append(name,remove);
                item.draggable=true;
                item.ondragstart=e=>{
                    dragged={id,source:{key,slot:i,index}};
                    e.dataTransfer.setData("text/plain",JSON.stringify(dragged));
                };
                el.append(item);
            });

            // allows subjects to be moved between boxes
            el.ondragover=e=>e.preventDefault();
            el.ondrop=e=>{
                e.preventDefault();
                let transfer;

                try{transfer=JSON.parse(e.dataTransfer.getData("text/plain"));}catch{}
                if(transfer?.source) {
                    const src=day(transfer.source.key);
                    src.slots[transfer.source.slot].splice(transfer.source.index,1);
                }
                const id=transfer?.id || e.dataTransfer.getData("text/plain");
                if(subject(id))d.slots[i].push(id);
                save();renderSlots();renderCalendar();
            };
        });
    }
    renderSlots();

    // saves notes and close day editor
    $("saveDay").onclick=()=>{d.notes=notes.value.slice(0,NOTE_LIMIT);save();renderCalendar();closeModal();};
    $("closeDay").onclick=closeModal;
}

// major functions

// clears all calendar entries and notes
$("clearBtn").onclick=()=>{
    if(!confirm("Clear all calendar entries and notes? Categories and subjects will remain."))return;
    data.days={};save();render();
};

// saves a backup file of calendar as JSON file onto pc
$("saveBtn").onclick=()=>{
    const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
    download(blob,"team-calendar-backup.json");
};

// allows upload of backup save file to load and continue working
$("loadBtn").onclick=()=>$("loadFile").click();
$("loadFile").onchange=async e=>{
    try{
        const file=e.target.files[0];if(!file)return;
        const loaded=JSON.parse(await file.text());
        if(!Array.isArray(loaded.categories)||!loaded.days)throw Error();
        data=loaded;
        save();render();
        alert("Calendar loaded successfully.");
    }catch{alert("Invalid calendar backup file.");}
    e.target.value="";
};

// downloads a file to the computer
function download(blob,name) {
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    a.href=url;a.download=name;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
}

// opens print and export popup window for options
$("printButton").onclick = () => {
    $("printModal").classList.remove("hidden");
};

// close print options
$("closePrint").onclick = () => {
    $("printModal").classList.add("hidden");
};

// opens browser's print window or save as PDF
$("pdfButton").onclick = () => {
    $("printModal").classList.add("hidden");
    window.print();
};

// exports calendar as an image (jpeg or png)
async function exportImage(type) {
    $("printModal").classList.add("hidden");

    if (!window.html2canvas) {
        alert("Export library failed to load.");
        return;
    }

    try {
        const canvas = await html2canvas($("calendarGrid"), {
            scale: 3,
            backgroundColor: "#ffffff"
        });

        const link = document.createElement("a");
        link.download = "TeamCalendar." + type;
        link.href = canvas.toDataURL(
            type === "jpeg" ? "image/jpeg" : "image/png",
            0.95
        );
        link.click();

    } catch (error) {
        console.error(error);
        alert("Export failed.");
    }
}

// connects image export buttons
$("jpegButton").onclick = () => exportImage("jpeg");
$("pngButton").onclick = () => exportImage("png");

// START

// draws calendar when page first opens/launches
render();
