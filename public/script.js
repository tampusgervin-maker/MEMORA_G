const STORAGE_KEY = "memoraAppState";

function showNoteMessage(element, message) {
  if (!element) return;
  element.textContent = message;
  element.hidden = message === "";
}

async function requestNotes(action, payload) {
  const isRead = payload === undefined;
  const options = {
    method: isRead ? "GET" : "POST",
    credentials: "same-origin",
    headers: {},
  };

  let url = "/api/notes";
  if (isRead) {
    url += `?action=${encodeURIComponent(action)}`;
  } else {
    options.headers["Content-Type"] = "application/json";
    options.headers["X-CSRF-Token"] = document.body.dataset.csrfToken;
    options.body = JSON.stringify({ action, ...payload });
  }

  const response = await fetch(url, options);
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("The server returned an invalid response. Please try again.");
  }

  if (!response.ok) {
    throw new Error(result.error || "The note request failed. Please try again.");
  }

  return result;
}

async function migrateLegacyNotes(userId) {
  const migrationKey = `memoraNotesMigrated:${userId}`;
  if (localStorage.getItem(migrationKey)) return false;

  const storageKey = `${STORAGE_KEY}:${userId}`;
  const rawState = localStorage.getItem(storageKey);
  let legacyNotes = [];

  if (rawState !== null) {
    let state;
    try {
      state = JSON.parse(rawState);
    } catch {
      throw new Error("Your saved browser notes could not be read for migration.");
    }

    if (!Array.isArray(state.users)) {
      throw new Error("Your saved browser notes have an invalid format.");
    }

    const user = state.users.find((item) => String(item.id) === userId);
    if (user) {
      if (!Array.isArray(user.notes)) {
        throw new Error("Your saved browser notes have an invalid format.");
      }
      legacyNotes = user.notes;
    }
  }

  for (let index = 0; index < legacyNotes.length; index += 100) {
    await requestNotes("import", {
      notes: legacyNotes.slice(index, index + 100),
    });
  }

  localStorage.setItem(migrationKey, "1");
  return legacyNotes.length > 0;
}

function redirectIfUnauthorized(expectedRole) {
  if (document.body.dataset.authRole !== expectedRole) {
    window.location.href = "/login";
    return true;
  }
  return false;
}

function initNotesDashboard() {
  if (redirectIfUnauthorized("user")) return;

  const userId = document.body.dataset.userId;
  const profileName = document.querySelector(".profile-name");
  const noteList = document.querySelector(".note-list");
  const noteTitleInput = document.getElementById("note-title");
  const noteBodyInput = document.getElementById("note-body");
  const noteDate = document.querySelector(".note-date");
  const message = document.getElementById("notes-message");
  const deleteButton = document.querySelector(".delete-note-btn");
  const newButton = document.querySelector(".new-note-btn");
  const noteCounter = document.querySelector(".sidebar-header .user-tag");
  const logoutLink = document.querySelector(".logout-btn");

  const notes = [];
  let selectedNoteId = null;
  let isLoaded = false;
  let isBusy = false;
  let isDirty = false;
  let saveTimer = null;
  let saveQueue = Promise.resolve();

  if (profileName) {
    profileName.textContent = document.body.dataset.userName || "User";
  }

  function selectedNote() {
    return notes.find((note) => String(note.id) === String(selectedNoteId)) || null;
  }

  function updateControls() {
    const hasSelection = selectedNote() !== null;
    if (newButton) newButton.disabled = !isLoaded || isBusy;
    if (deleteButton) deleteButton.disabled = !hasSelection || isBusy;
    if (noteTitleInput) noteTitleInput.disabled = !hasSelection || isBusy;
    if (noteBodyInput) noteBodyInput.disabled = !hasSelection || isBusy;
  }

  function renderList() {
    if (!noteList) return;
    noteList.replaceChildren();

    if (notes.length === 0) {
      const emptyState = document.createElement("p");
      emptyState.className = "empty-state";
      emptyState.textContent = isLoaded ? "No notes yet." : "Loading notes…";
      noteList.append(emptyState);
    }

    notes.forEach((note) => {
      const button = document.createElement("button");
      button.className = `note-item${String(note.id) === String(selectedNoteId) ? " active" : ""}`;
      button.type = "button";
      button.dataset.noteId = String(note.id);

      const title = document.createElement("span");
      title.className = "title";
      title.textContent = note.title || "Untitled note";

      const meta = document.createElement("span");
      meta.className = "meta";
      const updatedAt = new Date(note.updatedAt);
      meta.textContent = Number.isNaN(updatedAt.getTime())
        ? ""
        : updatedAt.toLocaleDateString();

      button.append(title, meta);
      button.addEventListener("click", async () => {
        if (String(note.id) === String(selectedNoteId)) return;
        try {
          await flushNoteSave();
          selectedNoteId = note.id;
          renderAll();
          showNoteMessage(message, "");
        } catch {
          updateControls();
        }
      });
      noteList.append(button);
    });

    if (noteCounter) noteCounter.textContent = String(notes.length);
  }

  function renderEditor() {
    const note = selectedNote();
    if (!note) {
      if (noteTitleInput) noteTitleInput.value = "";
      if (noteBodyInput) noteBodyInput.value = "";
      if (noteDate) noteDate.textContent = "No note selected";
      return;
    }

    if (noteTitleInput) noteTitleInput.value = note.title;
    if (noteBodyInput) noteBodyInput.value = note.body;
    if (noteDate) {
      const updatedAt = new Date(note.updatedAt);
      noteDate.textContent = Number.isNaN(updatedAt.getTime())
        ? "Date unavailable"
        : updatedAt.toLocaleDateString(undefined, { dateStyle: "medium" });
    }
  }

  function renderAll() {
    renderList();
    renderEditor();
    updateControls();
  }

  async function saveSelectedNote() {
    clearTimeout(saveTimer);
    if (!isDirty) return saveQueue;

    const note = selectedNote();
    if (!note) {
      isDirty = false;
      return saveQueue;
    }

    const noteId = note.id;
    const snapshot = {
      id: note.id,
      title: note.title,
      body: note.body,
    };
    isDirty = false;

    const operation = saveQueue
      .catch(() => {})
      .then(() => requestNotes("update", snapshot));
    saveQueue = operation;

    try {
      const result = await operation;
      const savedNote = notes.find((item) => String(item.id) === String(noteId));
      if (savedNote) savedNote.updatedAt = result.note.updatedAt;
      renderList();
      showNoteMessage(message, "");
    } catch (error) {
      isDirty = true;
      showNoteMessage(message, error.message);
      throw error;
    }
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      saveSelectedNote().catch(() => {});
    }, 400);
  }

  async function flushNoteSave() {
    clearTimeout(saveTimer);
    if (isDirty) return saveSelectedNote();
    return saveQueue;
  }

  async function loadNotes() {
    try {
      await migrateLegacyNotes(userId);
    } catch (error) {
      showNoteMessage(message, `Existing browser notes could not be imported: ${error.message}`);
    }

    try {
      const result = await requestNotes("list");
      notes.push(...result.notes);
      selectedNoteId = notes[0]?.id ?? null;
      isLoaded = true;
      renderAll();
    } catch (error) {
      showNoteMessage(message, error.message);
      updateControls();
    }
  }

  if (noteTitleInput) {
    noteTitleInput.addEventListener("input", (event) => {
      const note = selectedNote();
      if (!note) return;
      note.title = event.target.value;
      note.updatedAt = new Date().toISOString();
      isDirty = true;
      renderList();
      if (noteDate) {
        noteDate.textContent = new Date(note.updatedAt).toLocaleDateString(undefined, {
          dateStyle: "medium",
        });
      }
      scheduleSave();
    });
    noteTitleInput.addEventListener("blur", () => {
      flushNoteSave().catch(() => {});
    });
  }

  if (noteBodyInput) {
    noteBodyInput.addEventListener("input", (event) => {
      const note = selectedNote();
      if (!note) return;
      note.body = event.target.value;
      note.updatedAt = new Date().toISOString();
      isDirty = true;
      renderList();
      if (noteDate) {
        noteDate.textContent = new Date(note.updatedAt).toLocaleDateString(undefined, {
          dateStyle: "medium",
        });
      }
      scheduleSave();
    });
    noteBodyInput.addEventListener("blur", () => {
      flushNoteSave().catch(() => {});
    });
  }

  if (newButton) {
    newButton.addEventListener("click", async () => {
      isBusy = true;
      updateControls();
      try {
        await flushNoteSave();
        const result = await requestNotes("create", {});
        notes.unshift(result.note);
        selectedNoteId = result.note.id;
        showNoteMessage(message, "");
        renderAll();
        if (noteTitleInput) noteTitleInput.focus();
      } catch (error) {
        showNoteMessage(message, error.message);
      } finally {
        isBusy = false;
        updateControls();
      }
    });
  }

  if (deleteButton) {
    deleteButton.addEventListener("click", async () => {
      const note = selectedNote();
      if (!note || !window.confirm(`Delete "${note.title || "this note"}"?`)) return;

      isBusy = true;
      updateControls();
      clearTimeout(saveTimer);
      isDirty = false;
      try {
        await saveQueue.catch(() => {});
        await requestNotes("delete", { id: note.id });
        const index = notes.findIndex((item) => String(item.id) === String(note.id));
        if (index !== -1) notes.splice(index, 1);
        selectedNoteId = notes[0]?.id ?? null;
        showNoteMessage(message, "");
        renderAll();
      } catch (error) {
        showNoteMessage(message, error.message);
      } finally {
        isBusy = false;
        updateControls();
      }
    });
  }

  if (logoutLink) {
    logoutLink.addEventListener("click", async (event) => {
      if (!isDirty) return;
      event.preventDefault();
      try {
        await flushNoteSave();
        window.location.href = logoutLink.href;
      } catch {
        updateControls();
      }
    });
  }

  renderList();
  loadNotes();
}

function initAdminDashboard() {
  const userId = document.body.dataset.userId;
  const message = document.getElementById("admin-note-error");

  migrateLegacyNotes(userId)
    .then((imported) => {
      if (imported) window.location.reload();
    })
    .catch((error) => {
      console.error("Memora legacy note import failed:", error);
      showNoteMessage(message, `Existing browser notes could not be imported: ${error.message}`);
    });
}

function initPasswordToggles() {
  document.querySelectorAll("[data-password-toggle]").forEach((button) => {
    const fieldId = button.getAttribute("aria-controls");
    const input = fieldId ? document.getElementById(fieldId) : null;
    if (!input) return;

    button.addEventListener("click", () => {
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      button.setAttribute("aria-pressed", String(show));
      const label = show ? "Hide password" : "Show password";
      button.setAttribute("aria-label", label);
      button.setAttribute("title", label);

      input.focus({ preventScroll: true });
      if (typeof input.setSelectionRange === "function") {
        const end = input.value.length;
        input.setSelectionRange(end, end);
      }
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initPasswordToggles();

  const page = document.body.dataset.page;
  if (page === "notes") {
    initNotesDashboard();
  }
  if (page === "admin") initAdminDashboard();
});
