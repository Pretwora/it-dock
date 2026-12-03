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

const urlParams = new URLSearchParams(location.search);
const audienceParam = urlParams.get("audience");
const preferredAudience = ["personal", "business"].includes(audienceParam) ? audienceParam : "";

const brief = document.querySelector("#brief");
const form = document.querySelector("#brief-form");
const result = document.querySelector("#brief-result");
const error = document.querySelector("#brief-error");
const art = document.querySelector("#art-dialog");
const submit = form.querySelector('button[type="submit"]');
const submitLabel = submit.textContent;
submit.disabled = false;
const fields = ["task", "brief-name", "brief-email"].map(id => document.getElementById(id));
let draftKey = "";
let requestId = "";
let exampleDraft = "";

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
function openBrief({ audience = "", service = "", template = "" } = {}) {
  setMenu(false);
  if (!submit.disabled) {
    const task = form.elements.task;
    if (!template || !task.value.trim() || task.value === exampleDraft) {
      if (audience || preferredAudience) form.elements.who.value = audience || preferredAudience;
      if (service) form.elements.service.value = service;
      if (template) {
        task.value = template;
        exampleDraft = template;
      }
    }
    showEditor();
  }
  brief.showModal();
}

document.querySelectorAll("[data-brief]").forEach(button => button.addEventListener("click", () => {
  openBrief({ audience: button.dataset.brief, service: button.dataset.service });
}));
document.querySelector("[data-art]")?.addEventListener("click", () => art.showModal());

document.querySelectorAll("[data-close]").forEach(button => button.addEventListener("click", () => button.closest("dialog").close()));
document.querySelectorAll("dialog").forEach(dialog => dialog.addEventListener("click", event => {
  if (event.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
}));

const gallery = document.querySelector("#gallery-dialog");
if (gallery) {
  const links = Array.from(document.querySelectorAll("[data-gallery-image]"));
  const picture = gallery.querySelector(".gallery-image");
  const caption = gallery.querySelector("#gallery-title");
  const count = gallery.querySelector(".gallery-count");
  let current = 0;

  function showImage(index) {
    current = (index + links.length) % links.length;
    const link = links[current];
    picture.src = link.href;
    picture.alt = link.querySelector("img").alt;
    caption.textContent = link.dataset.caption;
    count.textContent = `${current + 1} из ${links.length}`;
  }

  links.forEach((link, index) => link.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    link.focus({ preventScroll: true });
    showImage(index);
    gallery.showModal();
  }));
  gallery.querySelectorAll("[data-gallery-step]").forEach(button => {
    button.hidden = links.length < 2;
    button.addEventListener("click", () => showImage(current + Number(button.dataset.galleryStep)));
  });
  gallery.addEventListener("keydown", event => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    showImage(current + (event.key === "ArrowLeft" ? -1 : 1));
  });
}

fields.forEach(field => field.addEventListener("input", () => setFieldError(field, "")));
form.addEventListener("submit", async event => {
  event.preventDefault();
  if (submit.disabled) return;
  error.textContent = "";
  const [task, name, email] = fields;
  const warnings = [
    !task.value.trim() ? "Опишите задачу." : "",
    !name.value.trim() ? "Укажите ваше имя." : "",
    !email.validity.valid || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value) ? "Укажите email, например name@example.com." : "",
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
  const data = {
    who: form.elements.who.value,
    service: form.elements.service.value,
    name: name.value.trim(),
    email: email.value.trim(),
    task: task.value.trim(),
  };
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
    exampleDraft = "";
    form.hidden = true;
    result.hidden = false;
    if (brief.open) document.querySelector("#brief-confirmation").focus();
  } catch {
    error.textContent = "Не удалось подтвердить отправку. Ваш текст на месте. Попробуйте ещё раз.";
  } finally {
    fields.forEach(field => { field.readOnly = false; });
    submit.disabled = false;
    submit.textContent = submitLabel;
  }
});

const scenarioSource = document.querySelector("#scenario-data");
if (scenarioSource) {
  const scenarios = JSON.parse(scenarioSource.textContent);
  const tabs = Array.from(document.querySelectorAll("[data-scenario]"));
  const stages = Array.from(document.querySelectorAll("[data-stage]"));
  const panel = document.querySelector("#scenario-panel");
  const audience = document.querySelector("#scenario-audience");
  const title = document.querySelector("#scenario-title");
  const description = document.querySelector("#scenario-description");
  const conversation = document.querySelector("#demo-conversation");
  const outcome = document.querySelector("#demo-outcome");
  const controls = document.querySelector("#demo-controls");
  let current = "mobile";
  let stage = 0;
  let choice = 0;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function message(type, text) {
    const item = element("div", `chat-message ${type}`);
    item.append(element("small", "", type === "client" ? "Вы" : "IT Dock"), element("p", "", text));
    return item;
  }

  function demoButton(className, label, action) {
    const button = element("button", className, label);
    button.type = "button";
    button.addEventListener("click", action);
    controls.append(button);
  }

  function renderExample(moveFocus = false) {
    const scenario = scenarios[current];
    const answer = scenario.choices[choice];
    tabs.forEach(tab => {
      const selected = tab.dataset.scenario === current;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    panel.setAttribute("aria-labelledby", `scenario-${current}`);
    audience.textContent = scenario.audience;
    title.textContent = scenario.title;
    description.textContent = scenario.description;
    stages.forEach((button, index) => {
      if (index === stage) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
      button.classList.toggle("is-complete", index < stage);
      button.querySelector(".journey-mark").textContent = index < stage ? "✓" : index + 1;
    });
    outcome.replaceChildren();
    controls.replaceChildren();

    if (stage === 0) {
      conversation.replaceChildren(message("client", scenario.request), message("support", scenario.question));
      scenario.choices.forEach((option, index) => {
        demoButton("demo-choice", option.text, () => {
          choice = index;
          stage = 1;
          renderExample(true);
        });
      });
    } else {
      const complete = stage === 2;
      conversation.replaceChildren(
        message("client", complete ? "Как убедиться, что всё работает?" : answer.text),
        message("support", complete ? scenario.check : answer.reply),
      );
      const card = element("div", complete ? "outcome-card success" : "outcome-card");
      card.tabIndex = -1;
      card.append(
        element("small", "", complete ? "Результат примера" : "План действий"),
        element("strong", "", complete ? scenario.result : answer.plan),
        element("p", "", complete ? answer.resultDetail : answer.detail),
      );
      outcome.append(card);
      if (!complete) demoButton("demo-next", "Проверить результат", () => {
        stage = 2;
        renderExample(true);
      });
    }
    if (moveFocus) (controls.querySelector("button") || outcome.firstElementChild)?.focus();
  }

  function selectExample(key) {
    if (!Object.hasOwn(scenarios, key)) return;
    current = key;
    stage = 0;
    choice = 0;
    renderExample();
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => selectExample(tab.dataset.scenario));
    tab.addEventListener("keydown", event => {
      const next = {
        ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index - 1 + tabs.length) % tabs.length,
        Home: 0, End: tabs.length - 1,
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      tabs[next].click();
      tabs[next].focus();
    });
  });
  stages.forEach(button => button.addEventListener("click", () => {
    stage = Number(button.dataset.stage);
    renderExample();
  }));
  document.querySelectorAll("[data-scenario-link]").forEach(link => link.addEventListener("click", () => {
    selectExample(link.dataset.scenarioLink);
  }));
  document.querySelector("#replay-demo").addEventListener("click", () => selectExample(current));
  document.querySelector("#scenario-brief").addEventListener("click", () => {
    const scenario = scenarios[current];
    openBrief({ audience: scenario.who, service: scenario.service, template: scenario.brief });
  });
  selectExample(Object.hasOwn(scenarios, urlParams.get("scenario")) ? urlParams.get("scenario") : "mobile");
}
