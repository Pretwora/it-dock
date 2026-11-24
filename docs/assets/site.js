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
matchMedia("(min-width:840px)").addEventListener("change", event => { if (event.matches) setMenu(false); });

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
const task = document.querySelector("#task");
const error = document.querySelector("#brief-error");
const preview = document.querySelector("#brief-preview");
const copyStatus = document.querySelector("#copy-status");
const art = document.querySelector("#art-dialog");
function showEditor() {
  result.hidden = true;
  form.hidden = false;
  error.textContent = "";
  task.removeAttribute("aria-invalid");
  copyStatus.textContent = "";
}
document.querySelectorAll("[data-brief]").forEach(button => button.addEventListener("click", () => {
  setMenu(false);
  const preferred = button.dataset.brief || document.querySelector('[role="tab"][aria-selected="true"]')?.getAttribute("aria-controls");
  if (preferred) form.elements.who.value = preferred;
  showEditor();
  brief.showModal();
}));
document.querySelector("[data-art]")?.addEventListener("click", () => art.showModal());
document.querySelectorAll("[data-close]").forEach(button => button.addEventListener("click", () => button.closest("dialog").close()));
document.querySelectorAll("dialog").forEach(dialog => dialog.addEventListener("click", event => {
  if (event.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
}));
task.addEventListener("input", () => {
  if (task.value.trim()) { task.removeAttribute("aria-invalid"); error.textContent = ""; }
});
form.addEventListener("submit", event => {
  event.preventDefault();
  const body = task.value.trim();
  if (!body) {
    task.setAttribute("aria-invalid", "true");
    error.textContent = "Опишите задачу хотя бы в нескольких словах.";
    task.focus();
    return;
  }
  const who = form.elements.who.value === "business" ? "Для компании" : "Для себя";
  preview.textContent = ["IT Dock · Бриф", who, "", body].join("\n");
  form.hidden = true;
  result.hidden = false;
  document.querySelector("#download-brief").focus();
});
document.querySelector("#edit-brief").addEventListener("click", () => { showEditor(); task.focus(); });
document.querySelector("#download-brief").addEventListener("click", () => {
  const blob = new Blob(["\uFEFF", preview.textContent], {type:"text/plain;charset=utf-8"});
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = "IT-Dock-brief.txt"; document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
});
document.querySelector("#copy-brief").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(preview.textContent);
    copyStatus.textContent = "Бриф скопирован.";
  } catch {
    const range = document.createRange();
    range.selectNodeContents(preview);
    const selection = getSelection();
    selection.removeAllRanges(); selection.addRange(range);
    copyStatus.textContent = "Текст выделен. Выберите «Копировать» в меню устройства.";
  }
});
