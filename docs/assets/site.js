"use strict";

const menuButton = document.querySelector("#nav-toggle");
const menu = document.querySelector("#mobile-nav");
function setMenu(open) {
  menu.hidden = !open;
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
}
menuButton.addEventListener("click", () => setMenu(menu.hidden));
menu.addEventListener("click", event => { if (event.target.closest("a")) setMenu(false); });
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !menu.hidden) {
    setMenu(false);
    menuButton.focus();
  }
});
document.addEventListener("click", event => {
  if (!menu.hidden && !event.target.closest(".topbar")) setMenu(false);
});
matchMedia("(min-width:940px)").addEventListener("change", event => { if (event.matches) setMenu(false); });

const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
function selectAudience(who, updateAddress) {
  tabs.forEach(tab => {
    const active = tab.getAttribute("aria-controls") === who;
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
    document.getElementById(tab.getAttribute("aria-controls")).hidden = !active;
  });
  if (updateAddress) {
    const address = new URL(location.href);
    address.searchParams.set("audience", who);
    history.replaceState(null, "", address);
  }
}
if (tabs.length) {
  selectAudience(new URLSearchParams(location.search).get("audience") === "business" ? "business" : "personal", false);
  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => selectAudience(tab.getAttribute("aria-controls"), true));
    tab.addEventListener("keydown", event => {
      const target = {ArrowRight:(index + 1) % tabs.length, ArrowLeft:(index - 1 + tabs.length) % tabs.length, Home:0, End:tabs.length - 1}[event.key];
      if (target === undefined) return;
      event.preventDefault();
      tabs[target].click();
      tabs[target].focus();
    });
  });
}

const brief = document.querySelector("#brief");
const form = document.querySelector("#brief-form");
const result = document.querySelector("#brief-result");
const error = document.querySelector("#brief-error");
const art = document.querySelector("#art-dialog");
const submit = form.querySelector('button[type="submit"]');
submit.disabled = false;
const fields = ["brief-name", "brief-email", "task"].map(id => document.getElementById(id));
let draftKey = "";
let requestId = "";

function setFieldError(field, message) {
  document.getElementById(field.getAttribute("aria-describedby")).textContent = message;
  if (message) field.setAttribute("aria-invalid", "true");
  else field.removeAttribute("aria-invalid");
}

function showEditor() {
  result.hidden = true;
  form.hidden = false;
  error.textContent = "";
  fields.forEach(field => setFieldError(field, ""));
}
document.querySelectorAll("[data-brief]").forEach(button => button.addEventListener("click", () => {
  setMenu(false);
  if (!submit.disabled) {
    const preferred = button.dataset.brief || document.querySelector('[role="tab"][aria-selected="true"]')?.getAttribute("aria-controls");
    if (preferred) form.elements.who.value = preferred;
    showEditor();
  }
  brief.showModal();
}));
document.querySelector("[data-art]")?.addEventListener("click", () => art.showModal());

const replay = document.querySelector("[data-art-replay]");
if (replay && "IntersectionObserver" in window) {
  const panel = replay.closest(".art-panel");
  const artwork = panel.querySelector(".hero-img");
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  const introKey = panel.dataset.introKey;
  let seen = true;
  let inView = false;
  let preparing = false;

  try { seen = sessionStorage.getItem(introKey) === "played"; } catch {}
  panel.classList.add("motion-ready");

  const stop = () => {
    panel.classList.remove("intro-pending", "is-playing", "is-first");
    replay.removeAttribute("aria-disabled");
  };
  const play = async () => {
    if (preference.matches || preparing || panel.classList.contains("is-playing")) return;
    preparing = true;
    replay.setAttribute("aria-disabled", "true");
    try {
      await artwork.decode();
      if (preference.matches || !inView || document.hidden) {
        stop();
        return;
      }
      panel.classList.toggle("is-first", panel.classList.contains("intro-pending"));
      panel.classList.remove("intro-pending");
      panel.classList.add("is-playing");
      seen = true;
      try { sessionStorage.setItem(introKey, "played"); } catch {}
    } catch {
      stop();
    } finally {
      preparing = false;
    }
  };
  const maybePlay = () => {
    if (inView && !seen && !document.hidden) void play();
  };

  replay.addEventListener("click", play);
  artwork.addEventListener("animationend", event => {
    if (event.animationName === "art-photo") stop();
  });
  const updatePreference = () => {
    replay.hidden = preference.matches;
    if (preference.matches) stop();
    else maybePlay();
  };
  updatePreference();
  preference.addEventListener("change", updatePreference);
  document.addEventListener("visibilitychange", maybePlay);
  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting && entry.intersectionRatio >= 0.25;
    maybePlay();
  }, { threshold: 0.25 });
  observer.observe(panel);
}

document.querySelectorAll("[data-close]").forEach(button => button.addEventListener("click", () => button.closest("dialog").close()));
document.querySelectorAll("dialog").forEach(dialog => dialog.addEventListener("click", event => {
  if (event.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
}));
fields.forEach(field => field.addEventListener("input", () => setFieldError(field, "")));
form.addEventListener("submit", async event => {
  event.preventDefault();
  if (submit.disabled) return;
  error.textContent = "";
  const [name, email, task] = fields;
  const warnings = [
    !name.value.trim() ? "Укажите ваше имя." : "",
    !email.validity.valid || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value) ? "Укажите email, например name@example.com." : "",
    !task.value.trim() ? "Опишите задачу." : "",
  ];
  fields.forEach((field, index) => setFieldError(field, warnings[index]));
  const invalid = warnings.findIndex(Boolean);
  if (invalid !== -1) {
    fields[invalid].focus();
    return;
  }
  if (!form.dataset.endpoint) {
    error.textContent = "Отправка заявок пока недоступна.";
    return;
  }
  const data = { who: form.elements.who.value, name: name.value.trim(), email: email.value.trim(), task: task.value.trim() };
  const key = JSON.stringify(data);
  if (draftKey !== key) {
    requestId = crypto.randomUUID();
    draftKey = key;
  }
  submit.disabled = true;
  submit.textContent = "Отправляем…";
  fields.forEach(field => { field.readOnly = true; });
  try {
    const response = await fetch(form.dataset.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, id: requestId }),
      signal: AbortSignal.timeout(15_000),
    });
    if (response.status === 429) {
      error.textContent = "Сейчас поступает много заявок. Попробуйте отправить чуть позже.";
      return;
    }
    if (response.status !== 202 || !(await response.json()).accepted) throw new Error("Request not accepted");
    form.reset();
    draftKey = "";
    form.hidden = true;
    result.hidden = false;
    if (brief.open) document.querySelector("#brief-confirmation").focus();
  } catch {
    error.textContent = "Не удалось подтвердить отправку. Ваш текст на месте. Попробуйте ещё раз.";
  } finally {
    fields.forEach(field => { field.readOnly = false; });
    submit.disabled = false;
    submit.textContent = "Отправить";
  }
});
