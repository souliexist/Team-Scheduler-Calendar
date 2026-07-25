"use strict";

const STORAGE_KEY = "staff-calendar-v1";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

// left side bar preset sorter
const ROLE_ORDER = {
  doctor: 1,
  "front-desk": 2,
  assistant: 3
};

// preset staff members
const defaultStaff = [
  { id: crypto.randomUUID(), name: "Dr.Tin", role: "doctor" },
  { id: crypto.randomUUID(), name: "Dr.Kuan", role: "doctor" },
  { id: crypto.randomUUID(), name: "Dr.Ma", role: "doctor" },
  { id: crypto.randomUUID(), name: "Dr.Meekay", role: "doctor" },

  { id: crypto.randomUUID(), name: "Wendy", role: "front-desk" },
  { id: crypto.randomUUID(), name: "Joanne", role: "front-desk" },
  { id: crypto.randomUUID(), name: "Tony", role: "front-desk" },
  { id: crypto.randomUUID(), name: "Dina", role: "front-desk" },

  { id: crypto.randomUUID(), name: "Xiu", role: "assistant" },
  { id: crypto.randomUUID(), name: "Vila", role: "assistant" },
  { id: crypto.randomUUID(), name: "Wing", role: "assistant" },
  { id: crypto.randomUUID(), name: "Amy", role: "assistant" },
  { id: crypto.randomUUID(), name: "Michelle", role: "assistant" },
  { id: crypto.randomUUID(), name: "Gabby", role: "assistant" }
];

// ----- current date, saved data, and selected month -----

const now = new Date();
let state = loadState();
let selectedYear = now.getFullYear();
let selectedMonth = now.getMonth();

const elements = {
  monthSelect: document.querySelector("#month-select"),
  yearSelect: document.querySelector("#year-select"),
  calendarGrid: document.querySelector("#calendar-grid"),
  staffList: document.querySelector("#staff-list"),
  staffSearch: document.querySelector("#staff-search"),
  printMonthTitle: document.querySelector("#print-month-title"),
  staffModal: document.querySelector("#staff-modal"),
  staffModalTitle: document.querySelector("#staff-modal-title"),
  staffForm: document.querySelector("#staff-form"),
  staffId: document.querySelector("#staff-id"),
  staffName: document.querySelector("#staff-name"),
  deleteStaffButton: document.querySelector("#delete-staff-button"),
  noteModal: document.querySelector("#note-modal"),
  noteDateKey: document.querySelector("#note-date-key"),
  noteDateLabel: document.querySelector("#note-date-label"),
  noteText: document.querySelector("#note-text")
};

// ----- saving and loading data from browser -----

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.staff) && saved.assignments && saved.notes) return saved;
  } catch (error) {
    console.warn("Could not read saved calendar data.", error);
  }
  return { staff: defaultStaff, assignments: {}, notes: {} };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// ----- helper functions (date and roles) -----
function formatDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function sameDate(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function roleLabel(role) {
  return role === "front-desk" ? "Front desk" : role.charAt(0).toUpperCase() + role.slice(1);
}

// ----- month and year selectors -----

function initializeSelectors() {
  MONTHS.forEach((month, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = month;
    elements.monthSelect.append(option);
  });

  const startYear = now.getFullYear() - 10;
  const endYear = now.getFullYear() + 20;
  for (let year = startYear; year <= endYear; year += 1) {
    const option = document.createElement("option");
    option.value = String(year);
    option.textContent = String(year);
    elements.yearSelect.append(option);
  }
  syncSelectors();
}

function syncSelectors() {
  elements.monthSelect.value = String(selectedMonth);
  elements.yearSelect.value = String(selectedYear);
  elements.printMonthTitle.textContent = `${MONTHS[selectedMonth]} ${selectedYear}`;
}

// ----- staff sidebar search tool, sorter, drag function, and display -----

function renderStaff() {
  const query = elements.staffSearch.value.trim().toLowerCase();

  const filtered = state.staff
    .filter((staff) => staff.name.toLowerCase().includes(query))
    .sort((a, b) => {
      const roleDifference = ROLE_ORDER[a.role] - ROLE_ORDER[b.role];

      if (roleDifference !== 0) {
        return roleDifference;
      }

      return a.name.localeCompare(b.name);
    });

  elements.staffList.replaceChildren();

  if (!filtered.length) {
    const empty = document.createElement("div");
    empty.className = "staff-empty";
    empty.textContent = query
      ? "No matching staff member."
      : "No staff added yet.";

    elements.staffList.append(empty);
    return;
  }

  filtered.forEach((staff) => {
    const card = document.createElement("div");
    card.className = `staff-card ${staff.role}`;
    card.draggable = true;
    card.dataset.staffId = staff.id;
    card.title = "Drag to a date or double-click to edit";

    const name = document.createElement("div");
    name.className = "staff-card-name";
    name.textContent = staff.name;

    const role = document.createElement("div");
    role.className = "staff-card-role";
    role.textContent = roleLabel(staff.role);

    card.append(name, role);

    card.addEventListener("dragstart", (event) => {
      event.dataTransfer.setData("text/plain", staff.id);
      event.dataTransfer.effectAllowed = "copy";
      card.classList.add("dragging");
    });

    card.addEventListener("dragend", () => {
      card.classList.remove("dragging");
    });

    card.addEventListener("dblclick", () => {
      openStaffModal(staff);
    });

    elements.staffList.append(card);
  });
}

// ----- calendar dates and staff assignment elements -----

function getCalendarDates(year, month) {
  const firstOfMonth = new Date(year, month, 1);
  const gridStart = new Date(year, month, 1 - firstOfMonth.getDay());
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    return date;
  });
}

function createAssignmentChip(staff, dateKey) {
  const chip = document.createElement("div");
  chip.className = `assignment-chip ${staff.role}`;
  chip.title = staff.name;
  chip.textContent = staff.name;

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "remove-assignment";
  remove.textContent = "×";
  remove.title = `Remove ${staff.name}`;
  remove.addEventListener("click", (event) => {
    event.stopPropagation();
    state.assignments[dateKey] = (state.assignments[dateKey] || []).filter((id) => id !== staff.id);
    if (!state.assignments[dateKey].length) delete state.assignments[dateKey];
    saveState();
    renderCalendar();
  });

  chip.append(remove);
  return chip;
}

function createScheduleArea(label, role, assignedStaff, dateKey, className = "schedule-section") {
  const section = document.createElement("div");
  section.className = className;

  const heading = document.createElement("div");
  heading.className = "schedule-label";
  heading.textContent = label;

  const list = document.createElement("div");
  list.className = "assignment-list";
  assignedStaff.filter((staff) => staff.role === role).forEach((staff) => list.append(createAssignmentChip(staff, dateKey)));

  section.append(heading, list);
  return section;
}

// ----- calendar display, notes, and dragNdrop scheduling function -----

function renderCalendar() {
  syncSelectors();
  elements.calendarGrid.replaceChildren();

  getCalendarDates(selectedYear, selectedMonth).forEach((date) => {
    const dateKey = formatDateKey(date);
    const cell = document.createElement("div");
    cell.className = "day-cell";
    cell.dataset.dateKey = dateKey;
    if (date.getMonth() !== selectedMonth) cell.classList.add("outside-month");
    if (sameDate(date, now)) cell.classList.add("today");

    const number = document.createElement("div");
    number.className = "day-number";
    number.textContent = String(date.getDate());
    cell.append(number);

    const note = state.notes[dateKey];
    if (note) {
      const indicator = document.createElement("span");
      indicator.className = "note-indicator";
      indicator.title = note;
      const notePreview = document.createElement("div");
      notePreview.className = "day-note";
      notePreview.textContent = note;
      notePreview.title = note;
      cell.append(indicator, notePreview);
    }

    const assignedIds = state.assignments[dateKey] || [];
    const assignedStaff = assignedIds.map((id) => state.staff.find((staff) => staff.id === id)).filter(Boolean);

    const layout = document.createElement("div");
    layout.className = "day-layout";
    const doctors = createScheduleArea("Doctors", "doctor", assignedStaff, dateKey, "schedule-column");
    const right = document.createElement("div");
    right.className = "schedule-right";
    right.append(
      createScheduleArea("Front desk", "front-desk", assignedStaff, dateKey),
      createScheduleArea("Assistants", "assistant", assignedStaff, dateKey)
    );
    layout.append(doctors, right);
    cell.append(layout);

    cell.addEventListener("dragover", (event) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      cell.classList.add("drop-target");
    });
    cell.addEventListener("dragleave", () => cell.classList.remove("drop-target"));
    cell.addEventListener("drop", (event) => {
      event.preventDefault();
      cell.classList.remove("drop-target");
      const staffId = event.dataTransfer.getData("text/plain");
      if (!state.staff.some((staff) => staff.id === staffId)) return;
      const current = state.assignments[dateKey] || [];
      if (!current.includes(staffId)) state.assignments[dateKey] = [...current, staffId];
      saveState();
      renderCalendar();
    });
    cell.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      openNoteModal(dateKey, date);
    });

    elements.calendarGrid.append(cell);
  });
}

// ----- staff and note popup windows -----

function openStaffModal(staff = null) {
  elements.staffForm.reset();
  if (staff) {
    elements.staffModalTitle.textContent = "Edit staff member";
    elements.staffId.value = staff.id;
    elements.staffName.value = staff.name;
    document.querySelector(`input[name="staff-role"][value="${staff.role}"]`).checked = true;
    elements.deleteStaffButton.classList.remove("hidden");
  } else {
    elements.staffModalTitle.textContent = "Add staff member";
    elements.staffId.value = "";
    document.querySelector('input[name="staff-role"][value="doctor"]').checked = true;
    elements.deleteStaffButton.classList.add("hidden");
  }
  elements.staffModal.classList.remove("hidden");
  requestAnimationFrame(() => elements.staffName.focus());
}

function closeStaffModal() {
  elements.staffModal.classList.add("hidden");
}

function openNoteModal(dateKey, date) {
  elements.noteDateKey.value = dateKey;
  elements.noteDateLabel.textContent = date.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  elements.noteText.value = state.notes[dateKey] || "";
  elements.noteModal.classList.remove("hidden");
  requestAnimationFrame(() => elements.noteText.focus());
}

function closeNoteModal() {
  elements.noteModal.classList.add("hidden");
}

// ----- month navigation and event listeners -----

function changeMonth(amount) {
  const next = new Date(selectedYear, selectedMonth + amount, 1);
  selectedYear = next.getFullYear();
  selectedMonth = next.getMonth();

  if (![...elements.yearSelect.options].some((option) => Number(option.value) === selectedYear)) {
    const option = document.createElement("option");
    option.value = String(selectedYear);
    option.textContent = String(selectedYear);
    elements.yearSelect.append(option);
  }
  renderCalendar();
}

document.querySelector("#add-staff-button").addEventListener("click", () => openStaffModal());
document.querySelector("#close-staff-modal").addEventListener("click", closeStaffModal);
document.querySelector("#cancel-staff-button").addEventListener("click", closeStaffModal);
document.querySelector("#close-note-modal").addEventListener("click", closeNoteModal);
document.querySelector("#cancel-note-button").addEventListener("click", closeNoteModal);
document.querySelector("#print-button").addEventListener("click", () => window.print());
document.querySelector("#previous-month").addEventListener("click", () => changeMonth(-1));
document.querySelector("#next-month").addEventListener("click", () => changeMonth(1));
document.querySelector("#today-button").addEventListener("click", () => {
  selectedYear = now.getFullYear();
  selectedMonth = now.getMonth();
  renderCalendar();
});

elements.monthSelect.addEventListener("change", () => {
  selectedMonth = Number(elements.monthSelect.value);
  renderCalendar();
});
elements.yearSelect.addEventListener("change", () => {
  selectedYear = Number(elements.yearSelect.value);
  renderCalendar();
});
elements.staffSearch.addEventListener("input", renderStaff);

// ----- add, edit, and delete staff -----

elements.staffForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const id = elements.staffId.value;
  const name = elements.staffName.value.trim();
  const role = document.querySelector('input[name="staff-role"]:checked').value;
  if (!name) return;

  if (id) {
    const staff = state.staff.find((item) => item.id === id);
    if (staff) {
      staff.name = name;
      staff.role = role;
    }
  } else {
    state.staff.push({ id: crypto.randomUUID(), name, role });
  }
  saveState();
  closeStaffModal();
  renderStaff();
  renderCalendar();
});

elements.deleteStaffButton.addEventListener("click", () => {
  const id = elements.staffId.value;
  if (!id) return;
  state.staff = state.staff.filter((staff) => staff.id !== id);
  Object.keys(state.assignments).forEach((dateKey) => {
    state.assignments[dateKey] = state.assignments[dateKey].filter((staffId) => staffId !== id);
    if (!state.assignments[dateKey].length) delete state.assignments[dateKey];
  });
  saveState();
  closeStaffModal();
  renderStaff();
  renderCalendar();
});

// ----- save and delete notes -----

document.querySelector("#note-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const dateKey = elements.noteDateKey.value;
  const note = elements.noteText.value.trim();
  if (note) state.notes[dateKey] = note;
  else delete state.notes[dateKey];
  saveState();
  closeNoteModal();
  renderCalendar();
});

document.querySelector("#delete-note-button").addEventListener("click", () => {
  delete state.notes[elements.noteDateKey.value];
  saveState();
  closeNoteModal();
  renderCalendar();
});

// ----- reset function -----

document.querySelector("#clear-month-button").addEventListener("click", () => {
  const monthPrefix = `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}-`;
  const hasData = Object.keys(state.assignments).some((key) => key.startsWith(monthPrefix)) || Object.keys(state.notes).some((key) => key.startsWith(monthPrefix));
  if (!hasData) return;
  if (!confirm(`Clear all assignments and notes for ${MONTHS[selectedMonth]} ${selectedYear}?`)) return;
  Object.keys(state.assignments).filter((key) => key.startsWith(monthPrefix)).forEach((key) => delete state.assignments[key]);
  Object.keys(state.notes).filter((key) => key.startsWith(monthPrefix)).forEach((key) => delete state.notes[key]);
  saveState();
  renderCalendar();
});

// ----- closing popups by clicking outside or pressing escape -----

[elements.staffModal, elements.noteModal].forEach((modal) => {
  modal.addEventListener("mousedown", (event) => {
    if (event.target === modal) modal.classList.add("hidden");
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeStaffModal();
    closeNoteModal();
  }
});

// ----- app startup -----

initializeSelectors();
renderStaff();
renderCalendar();
