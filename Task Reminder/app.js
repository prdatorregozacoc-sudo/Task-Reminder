const STORAGE_KEY = "eventflow.events";
const SESSION_KEY = "eventflow.session";
const DEMO_USERNAME = "admin";
const DEMO_PASSWORD = "Admin@123";

const elements = {
  loginScreen: document.getElementById("login-screen"),
  appShell: document.getElementById("app-shell"),
  loginForm: document.getElementById("login-form"),
  loginError: document.getElementById("login-error"),
  loginBtn: document.getElementById("login-btn"),
  username: document.getElementById("username"),
  password: document.getElementById("password"),
  sessionUser: document.getElementById("session-user"),
  logoutBtn: document.getElementById("logout-btn"),
  exitBtn: document.getElementById("exit-btn"),
  navItems: [...document.querySelectorAll(".nav-item[data-panel]")],
  panels: [...document.querySelectorAll(".panel")],
  totalEvents: document.getElementById("total-events"),
  nextEvent: document.getElementById("next-event"),
  addForm: document.getElementById("add-form"),
  addMessage: document.querySelector('[data-form-message="add"]'),
  eventsList: document.getElementById("events-list"),
  editKey: document.getElementById("edit-key"),
  loadEditBtn: document.getElementById("load-edit-btn"),
  editForm: document.getElementById("edit-form"),
  editEmpty: document.getElementById("edit-empty"),
  editIdLabel: document.getElementById("edit-id-label"),
  editMessage: document.querySelector('[data-form-message="edit"]'),
  deleteKey: document.getElementById("delete-key"),
  deletePreviewBtn: document.getElementById("delete-preview-btn"),
  deleteModal: document.getElementById("delete-modal"),
  deleteModalBody: document.getElementById("delete-modal-body"),
  cancelDeleteBtn: document.getElementById("cancel-delete-btn"),
  confirmDeleteBtn: document.getElementById("confirm-delete-btn"),
  toastRegion: document.getElementById("toast-region"),
};

const state = {
  events: loadEvents(),
  session: loadSession(),
  activeEditId: null,
  pendingDeleteId: null,
};

function loadEvents() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveEvents() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.events));
}

function loadSession() {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
  } catch {
    return null;
  }
}

function saveSession(user) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

function clearSession() {
  sessionStorage.removeItem(SESSION_KEY);
}

function parseDateTime(value, { allowPast = false } = {}) {
  const trimmed = value.trim();
  const match = trimmed.match(
    /^(0[1-9]|1[0-2])\/(0[1-9]|[12]\d|3[01])\/(\d{4})\s(0[1-9]|1[0-2]):([0-5]\d):([0-5]\d)$/
  );

  if (!match) {
    return { valid: false, error: "Use MM/DD/YYYY HH:MM:SS." };
  }

  const [, mm, dd, yyyy, hh, min, ss] = match;
  const year = Number(yyyy);
  const month = Number(mm) - 1;
  const day = Number(dd);
  const hour = Number(hh);
  const minute = Number(min);
  const second = Number(ss);
  const date = new Date(year, month, day, hour, minute, second);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month ||
    date.getDate() !== day ||
    date.getHours() !== hour ||
    date.getMinutes() !== minute ||
    date.getSeconds() !== second
  ) {
    return { valid: false, error: "That date does not exist." };
  }

  if (!allowPast && date.getTime() < Date.now()) {
    return { valid: false, error: "Event date and time must be in the future." };
  }

  return { valid: true, date };
}

function toDisplayDate(dateString) {
  const [datePart, timePart] = dateString.split(" ");
  const [mm, dd, yyyy] = datePart.split("/");
  const [hh, min, ss] = timePart.split(":");
  return `${mm}/${dd}/${yyyy} ${hh}:${min}:${ss}`;
}

function normalizeText(value) {
  return value.trim().replace(/\s+/g, " ");
}

function getSortedEvents() {
  return [...state.events].sort((a, b) => getEventTimestamp(a) - getEventTimestamp(b));
}

function getEventTimestamp(event) {
  if (typeof event.timestamp === "number" && Number.isFinite(event.timestamp)) {
    return event.timestamp;
  }

  const parsed = parseDateTime(event.datetime, { allowPast: true });
  return parsed.valid ? parsed.date.getTime() : Number.MAX_SAFE_INTEGER;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function createEventId() {
  const random = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `EVT-${Date.now().toString().slice(-6)}-${random}`;
}

function setMessage(node, text, type = "neutral") {
  if (!node) return;
  node.textContent = text;
  node.dataset.state = type;
  node.style.color =
    type === "success" ? "var(--accent-strong)" : type === "error" ? "var(--danger)" : "var(--muted)";
}

function showToast(title, detail = "", type = "success") {
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.innerHTML = `<p>${escapeHtml(title)}</p>${detail ? `<small>${escapeHtml(detail)}</small>` : ""}`;
  elements.toastRegion.appendChild(toast);
  window.setTimeout(() => toast.remove(), 2600);
}

function setLoading(button, loading) {
  button.disabled = loading;
  button.classList.toggle("btn-loading", loading);
}

function eventKeyToIndex(key) {
  const trimmed = key.trim();
  if (!trimmed) return null;

  if (/^\d+$/.test(trimmed)) {
    const index = Number(trimmed) - 1;
    const sorted = getSortedEvents();
    return sorted[index]?.id ?? null;
  }

  return state.events.find((event) => event.id.toLowerCase() === trimmed.toLowerCase())?.id ?? null;
}

function findEventByKey(key) {
  const id = eventKeyToIndex(key);
  if (!id) return null;
  return state.events.find((event) => event.id === id) ?? null;
}

function validateEventPayload(rawValues) {
  const title = normalizeText(rawValues.title);
  const people = normalizeText(rawValues.people);
  const description = normalizeText(rawValues.description);
  const datetime = normalizeText(rawValues.datetime);

  if (!title) return { valid: false, error: "Event title is required." };
  if (!people) return { valid: false, error: "People involved is required." };
  if (!description) return { valid: false, error: "Description is required." };

  const parsed = parseDateTime(datetime);
  if (!parsed.valid) return { valid: false, error: parsed.error };

  return {
    valid: true,
    data: { title, people, description, datetime, timestamp: parsed.date.getTime() },
  };
}

function buildEventFromForm(form, existingId = null) {
  const fields = form.elements;
  const rawValues = {
    title: fields.title.value,
    datetime: fields.datetime.value,
    people: fields.people.value,
    description: fields.description.value,
  };

  const result = validateEventPayload(rawValues);
  if (!result.valid) {
    return result;
  }

  return {
    valid: true,
    data: {
      id: existingId || createEventId(),
      ...result.data,
    },
  };
}

function renderDashboard() {
  const sorted = getSortedEvents();
  elements.totalEvents.textContent = String(sorted.length);
  elements.nextEvent.textContent = sorted[0]
    ? `${sorted[0].title} - ${toDisplayDate(sorted[0].datetime)}`
    : "None";
}

function renderView() {
  const sorted = getSortedEvents();
  elements.eventsList.innerHTML = "";

  if (!sorted.length) {
    elements.eventsList.innerHTML = `<div class="empty-state">No events to view</div>`;
    return;
  }

  sorted.forEach((event, index) => {
    const card = document.createElement("article");
    card.className = "event-card";
    card.innerHTML = `
      <div class="event-card-head">
        <div>
          <p class="event-title">${escapeHtml(event.title)}</p>
          <div class="event-meta">
            <span class="chip">#${index + 1}</span>
            <span class="chip">${escapeHtml(event.id)}</span>
          </div>
        </div>
        <div class="event-meta">
          <span>${escapeHtml(event.datetime)}</span>
        </div>
      </div>
      <div class="event-meta">
        <span><strong>People:</strong> ${escapeHtml(event.people)}</span>
      </div>
      <p class="event-desc">${escapeHtml(event.description)}</p>
      <div class="event-actions">
        <button class="secondary-btn" data-action="edit" data-id="${event.id}">Edit</button>
        <button class="danger-btn" data-action="delete" data-id="${event.id}">Delete</button>
      </div>
    `;

    elements.eventsList.appendChild(card);
  });
}

function resetEditPanel() {
  state.activeEditId = null;
  elements.editForm.classList.add("hidden");
  elements.editEmpty.classList.remove("hidden");
  elements.editIdLabel.textContent = "None";
  elements.editForm.reset();
  setMessage(elements.editMessage, "");
}

function renderEditForm(event) {
  state.activeEditId = event.id;
  elements.editIdLabel.textContent = event.id;
  elements.editForm.elements.title.value = event.title;
  elements.editForm.elements.datetime.value = event.datetime;
  elements.editForm.elements.people.value = event.people;
  elements.editForm.elements.description.value = event.description;
  elements.editEmpty.classList.add("hidden");
  elements.editForm.classList.remove("hidden");
  setMessage(elements.editMessage, `Loaded ${event.id}. Update any field and save.`, "success");
}

function renderDeleteModal(event) {
  state.pendingDeleteId = event.id;
  elements.deleteModalBody.textContent = `Delete "${event.title}" scheduled for ${event.datetime}? This action cannot be undone.`;
  elements.deleteModal.classList.remove("hidden");
}

function closeDeleteModal() {
  elements.deleteModal.classList.add("hidden");
  state.pendingDeleteId = null;
}

function upsertEvent(updatedEvent) {
  const index = state.events.findIndex((event) => event.id === updatedEvent.id);
  if (index === -1) {
    state.events.push(updatedEvent);
  } else {
    state.events[index] = updatedEvent;
  }
  saveEvents();
  renderDashboard();
  renderView();
}

function removeEventById(id) {
  state.events = state.events.filter((event) => event.id !== id);
  saveEvents();
  renderDashboard();
  renderView();
}

function setActivePanel(panelName) {
  elements.navItems.forEach((item) => {
    item.classList.toggle("active", item.dataset.panel === panelName);
  });

  elements.panels.forEach((panel) => {
    panel.classList.toggle("active-panel", panel.id === `${panelName}-panel`);
  });
}

function renderShell() {
  const loggedIn = Boolean(state.session);
  elements.loginScreen.classList.toggle("active", !loggedIn);
  elements.appShell.classList.toggle("active", loggedIn);

  if (loggedIn) {
    elements.sessionUser.textContent = `Logged in as ${state.session.username}`;
    renderDashboard();
    renderView();
    resetEditPanel();
    setActivePanel("dashboard");
  }
}

function handleLogin(event) {
  event.preventDefault();
  const username = normalizeText(elements.username.value);
  const password = elements.password.value;

  if (!username || !password) {
    elements.loginError.textContent = "Both username and password are required.";
    return;
  }

  if (username !== DEMO_USERNAME || password !== DEMO_PASSWORD) {
    elements.loginError.textContent = "Invalid credentials. Try admin / Admin@123.";
    return;
  }

  setLoading(elements.loginBtn, true);
  elements.loginError.textContent = "";

  window.setTimeout(() => {
    saveSession({ username });
    state.session = { username };
    setLoading(elements.loginBtn, false);
    renderShell();
    showToast("Login successful", `Welcome, ${username}.`);
  }, 450);
}

function logout() {
  clearSession();
  state.session = null;
  elements.username.value = "";
  elements.password.value = "";
  renderShell();
  showToast("Logged out", "You returned to the login screen.");
}

function exitApp() {
  // Browsers only allow closing tabs that were opened by script, so we try first
  // and then fall back to a visible message if the browser blocks it.
  const closed = window.close();
  if (!closed) {
    showToast("Exit blocked by browser", "You can close the tab manually.", "error");
  }
}

function handleAdd(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const submitBtn = form.querySelector("button[type='submit']");
  const result = buildEventFromForm(form);

  if (!result.valid) {
    setMessage(elements.addMessage, result.error, "error");
    showToast("Could not add event", result.error, "error");
    return;
  }

  setLoading(submitBtn, true);
  setMessage(elements.addMessage, "Saving event...", "neutral");

  window.setTimeout(() => {
    upsertEvent(result.data);
    form.reset();
    setLoading(submitBtn, false);
    setMessage(elements.addMessage, "Event added successfully.", "success");
    showToast("Event added", `${result.data.title} has been saved.`);
  }, 450);
}

function loadEventIntoEditForm() {
  const key = elements.editKey.value;
  const event = findEventByKey(key);

  if (!event) {
    setMessage(elements.editMessage, "Event not found. Check the ID or index.", "error");
    showToast("Edit failed", "Event not found.", "error");
    return;
  }

  renderEditForm(event);
  setActivePanel("edit");
}

function handleEdit(event) {
  event.preventDefault();

  if (!state.activeEditId) {
    setMessage(elements.editMessage, "Load an event before saving changes.", "error");
    return;
  }

  const submitBtn = event.currentTarget.querySelector("button[type='submit']");
  const result = buildEventFromForm(event.currentTarget, state.activeEditId);

  if (!result.valid) {
    setMessage(elements.editMessage, result.error, "error");
    showToast("Could not update event", result.error, "error");
    return;
  }

  setLoading(submitBtn, true);
  setMessage(elements.editMessage, "Updating event...", "neutral");

  window.setTimeout(() => {
    upsertEvent(result.data);
    setLoading(submitBtn, false);
    setMessage(elements.editMessage, "Event updated successfully.", "success");
    showToast("Event updated successfully", result.data.title);
    renderEditForm(result.data);
  }, 450);
}

function previewDelete() {
  const key = elements.deleteKey.value;
  const event = findEventByKey(key);

  if (!event) {
    showToast("Delete failed", "Event not found.", "error");
    return;
  }

  renderDeleteModal(event);
}

function handleDeleteConfirm() {
  if (!state.pendingDeleteId) return;

  const event = state.events.find((item) => item.id === state.pendingDeleteId);
  if (!event) {
    closeDeleteModal();
    showToast("Delete failed", "Event no longer exists.", "error");
    return;
  }

  removeEventById(event.id);
  closeDeleteModal();
  elements.deleteKey.value = "";
  showToast("Event deleted", `${event.title} was removed.`);
}

elements.loginForm.addEventListener("submit", handleLogin);
elements.logoutBtn.addEventListener("click", logout);
elements.exitBtn.addEventListener("click", exitApp);

elements.navItems.forEach((item) => {
  item.addEventListener("click", () => setActivePanel(item.dataset.panel));
});

elements.addForm.addEventListener("submit", handleAdd);
elements.loadEditBtn.addEventListener("click", loadEventIntoEditForm);
elements.editForm.addEventListener("submit", handleEdit);
elements.deletePreviewBtn.addEventListener("click", previewDelete);
elements.cancelDeleteBtn.addEventListener("click", closeDeleteModal);
elements.confirmDeleteBtn.addEventListener("click", handleDeleteConfirm);
elements.deleteModal.addEventListener("click", (event) => {
  if (event.target === elements.deleteModal) closeDeleteModal();
});

elements.eventsList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const eventId = button.dataset.id;
  const selected = state.events.find((item) => item.id === eventId);
  if (!selected) {
    showToast("Action failed", "Event not found.", "error");
    return;
  }

  if (button.dataset.action === "edit") {
    renderEditForm(selected);
    setActivePanel("edit");
  }

  if (button.dataset.action === "delete") {
    renderDeleteModal(selected);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !elements.deleteModal.classList.contains("hidden")) {
    closeDeleteModal();
  }
});

renderShell();
renderDashboard();
renderView();
