"use strict";

const panel = document.getElementById("chat-panel");
const launcher = document.getElementById("chat-launcher");
const messages = document.getElementById("chat-messages");
const input = document.getElementById("chat-input");
const chatForm = document.getElementById("chat-form");
const sendButton = chatForm.querySelector("button");

let sending = false;

/* --------------------------------------------------------------------------
   Markdown rendering (marked + DOMPurify, both vendored locally)
   -------------------------------------------------------------------------- */

const markdownReady = Boolean(window.marked && window.DOMPurify);

if (markdownReady) {
  window.marked.setOptions({ gfm: true, breaks: true });

  window.DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    if (node.tagName === "A") {
      node.setAttribute("target", "_blank");
      node.setAttribute("rel", "noopener noreferrer");
    }
  });
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function renderMarkdown(text) {
  const source = String(text ?? "");

  if (!markdownReady) {
    return escapeHtml(source).replace(/\r?\n/g, "<br>");
  }

  try {
    const html = window.marked.parse(source);

    return window.DOMPurify.sanitize(html, {
      USE_PROFILES: { html: true },
      FORBID_ATTR: ["style"],
      FORBID_TAGS: [
        "img",
        "picture",
        "style",
        "iframe",
        "form",
        "input",
        "button",
        "textarea",
        "select",
        "option",
      ],
    });
  } catch (error) {
    console.error("Markdown :", error);
    return escapeHtml(source).replace(/\r?\n/g, "<br>");
  }
}

/* --------------------------------------------------------------------------
   Style quiz
   -------------------------------------------------------------------------- */

const QUIZ_STYLES = {
  Lolita: {
    emoji: "🎀",
    blurb:
      "Romantique et codifié : jupes volumineuses, dentelle, rubans et blouses délicates.",
  },
  "Jirai Kei": {
    emoji: "🖤",
    blurb:
      "Un mélange sombre et romantique : noir, rose, rubans, volants et détails travaillés.",
  },
  Gyaru: {
    emoji: "✨",
    blurb:
      "Expressif et affirmé : looks marquants, accessoires visibles et associations audacieuses.",
  },
  "Mori Kei": {
    emoji: "🍃",
    blurb:
      "Naturel et confortable : superpositions, matières douces et couleurs terreuses.",
  },
  Decora: {
    emoji: "🌈",
    blurb:
      "Coloré et ludique : accessoires accumulés, couleurs vives et motifs amusants.",
  },
  "Visual Kei": {
    emoji: "⚡",
    blurb:
      "Théâtral et spectaculaire : silhouettes structurées, contrastes et détails métallisés.",
  },
  "Fairy Kei": {
    emoji: "🦄",
    blurb:
      "Doux et rêveur : pastels, références rétro et ambiance kawaii.",
  },
  Harajuku: {
    emoji: "💜",
    blurb:
      "Créatif et libre : mélanges inattendus, street style et personnalité assumée.",
  },
  "Yami Kawaii": {
    emoji: "🩷",
    blurb:
      "Kawaii avec une touche sombre : pastel, noir et motifs contrastés.",
  },
  "Hime Gyaru": {
    emoji: "👑",
    blurb:
      "Esprit princesse : robes décorées, volants, accessoires élégants et détails romantiques.",
  },
  "Otome Kei": {
    emoji: "🫖",
    blurb:
      "Féminin et vintage : lignes douces, tons délicats et allure raffinée.",
  },
  "Yume Kawaii": {
    emoji: "☁️",
    blurb:
      "Univers doux et rêveur : pastels, motifs mignons et silhouettes légères.",
  },
  "Dark Academia": {
    emoji: "📚",
    blurb:
      "Inspiration scolaire et vintage : chemises, tons crème et ambiance studieuse.",
  },
  Seifuku: {
    emoji: "⚓",
    blurb:
      "Inspiration uniforme japonais : jupe plissée, marine et blouse propre.",
  },
  Kogal: {
    emoji: "🩶",
    blurb:
      "Street et scolaire : jupe plissée, allure décontractée et accessoires tendance.",
  },
};

const QUIZ_STYLE_ORDER = Object.keys(QUIZ_STYLES);

const QUIZ = [
  {
    title: "Quelle ambiance te parle le plus ?",
    options: [
      {
        label: "Romantique et délicate",
        weights: {
          Lolita: 3,
          "Hime Gyaru": 2,
          "Otome Kei": 2,
          "Fairy Kei": 1,
        },
      },
      {
        label: "Sombre et mystérieuse",
        weights: {
          "Jirai Kei": 3,
          "Yami Kawaii": 2,
          "Visual Kei": 1,
        },
      },
      {
        label: "Naturelle et cosy",
        weights: { "Mori Kei": 4, "Otome Kei": 1 },
      },
      {
        label: "Colorée et ludique",
        weights: {
          Decora: 3,
          "Fairy Kei": 2,
          Harajuku: 1,
          "Yume Kawaii": 1,
        },
      },
      {
        label: "Audacieuse et street",
        weights: { Gyaru: 3, Harajuku: 2, Kogal: 2 },
      },
      {
        label: "Théâtrale et spectaculaire",
        weights: { "Visual Kei": 3, "Hime Gyaru": 1 },
      },
    ],
  },
  {
    title: "Quelles couleurs t'attirent ?",
    options: [
      {
        label: "Pastel / rose poudré",
        weights: {
          "Fairy Kei": 3,
          "Yume Kawaii": 2,
          Lolita: 1,
          "Hime Gyaru": 1,
        },
      },
      {
        label: "Noir + rose / bordeaux",
        weights: {
          "Jirai Kei": 3,
          "Yami Kawaii": 2,
          "Visual Kei": 1,
        },
      },
      {
        label: "Tons naturels / beige / vert",
        weights: {
          "Mori Kei": 3,
          "Dark Academia": 1,
          "Otome Kei": 1,
        },
      },
      {
        label: "Vives / multicolores",
        weights: { Decora: 3, Harajuku: 2, "Fairy Kei": 1 },
      },
      {
        label: "Noir / argent / métal",
        weights: {
          "Visual Kei": 3,
          "Jirai Kei": 1,
          "Yami Kawaii": 1,
        },
      },
      {
        label: "Bleu marine / blanc / crème",
        weights: {
          Seifuku: 3,
          Kogal: 2,
          "Dark Academia": 2,
          "Otome Kei": 1,
        },
      },
    ],
  },
  {
    title: "Quelle silhouette te ressemble ?",
    options: [
      {
        label: "Jupe volumineuse et dentelle",
        weights: { Lolita: 3, "Hime Gyaru": 2 },
      },
      {
        label: "Superpositions confortables",
        weights: {
          "Mori Kei": 3,
          "Otome Kei": 1,
          "Dark Academia": 1,
        },
      },
      {
        label: "Court, ajusté, affirmé",
        weights: { Gyaru: 2, Kogal: 3, "Jirai Kei": 1 },
      },
      {
        label: "Structuré et théâtral",
        weights: { "Visual Kei": 3, "Hime Gyaru": 1 },
      },
      {
        label: "Accessoires partout",
        weights: { Decora: 3, Harajuku: 2, "Fairy Kei": 1 },
      },
      {
        label: "Sobre et pratique",
        weights: {
          "Dark Academia": 2,
          Seifuku: 2,
          "Mori Kei": 1,
        },
      },
    ],
  },
  {
    title: "Comment veux-tu te sentir dans tes vêtements ?",
    options: [
      {
        label: "Comme une poupée",
        weights: {
          Lolita: 2,
          "Hime Gyaru": 3,
          "Otome Kei": 1,
          "Yume Kawaii": 1,
        },
      },
      {
        label: "Mystérieuse / fatale",
        weights: {
          "Jirai Kei": 2,
          "Yami Kawaii": 3,
          "Visual Kei": 1,
        },
      },
      {
        label: "Libre / créative",
        weights: { Decora: 2, Harajuku: 3, "Fairy Kei": 1 },
      },
      {
        label: "Douce / rêveuse",
        weights: {
          "Fairy Kei": 3,
          "Yume Kawaii": 3,
          "Mori Kei": 1,
        },
      },
      {
        label: "Confiante / remarquée",
        weights: { Gyaru: 3, Kogal: 1, "Visual Kei": 1 },
      },
      {
        label: "Élégante / discrète",
        weights: {
          "Otome Kei": 2,
          "Dark Academia": 2,
          Seifuku: 1,
        },
      },
    ],
  },
  {
    title: "C'est pour quelle occasion ?",
    options: [
      {
        label: "Tous les jours",
        weights: {
          "Mori Kei": 2,
          Kogal: 2,
          "Yami Kawaii": 1,
          "Dark Academia": 1,
        },
      },
      {
        label: "Sorties entre ami·es",
        weights: {
          Gyaru: 3,
          Decora: 2,
          "Jirai Kei": 1,
          Harajuku: 1,
        },
      },
      {
        label: "Événement / concert",
        weights: {
          "Visual Kei": 3,
          Lolita: 1,
          "Hime Gyaru": 1,
        },
      },
      {
        label: "Photos / convention",
        weights: {
          "Hime Gyaru": 2,
          Lolita: 2,
          "Fairy Kei": 1,
          "Yume Kawaii": 1,
        },
      },
      {
        label: "Le confort avant tout",
        weights: {
          "Mori Kei": 3,
          "Otome Kei": 1,
          Seifuku: 1,
        },
      },
      {
        label: "Peu importe, je veux m'exprimer",
        weights: {
          Harajuku: 2,
          Decora: 1,
          "Yami Kawaii": 1,
          "Jirai Kei": 1,
          Gyaru: 1,
        },
      },
    ],
  },
];

const QUIZ_START_PATTERN =
  /\b(quiz|questionnaire)\b|test\s+(de\s+|du\s+)?style/;
const QUIZ_HELP_PATTERN =
  /aide[- ]?moi.*choisir.*(style|look|univers|esthetique)|m['’]?aider.*choisir.*(style|look|univers|esthetique)|choisir\s+(mon|un)\s+style|trouver\s+(mon|un)\s+style|quel\s+style|style\s+qui\s+me\s+correspond|conseil.*style|cherche.*(mon|un)\s+style/;

let quizState = null;

function normalizeText(value) {
  return String(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function detectQuizIntent(text) {
  const normalized = normalizeText(text);
  if (QUIZ_START_PATTERN.test(normalized)) return "start";
  if (QUIZ_HELP_PATTERN.test(normalized)) return "offer";
  return null;
}

function addBotCard(build) {
  const message = document.createElement("div");
  message.className = "message bot quiz-card";

  const body = document.createElement("div");
  body.className = "message-body";
  build(body);

  const time = document.createElement("small");
  time.textContent = formatTime();

  message.append(body, time);
  messages.appendChild(message);
  scrollToBottom();
  return message;
}

function offerQuiz() {
  addBotCard((body) => {
    body.innerHTML = renderMarkdown(
      "Je peux t'aider avec un **quiz de style** 🌸\n\n" +
        "5 questions rapides sur tes couleurs, ta silhouette et l'ambiance qui te parle… " +
        "et je te propose les univers qui te ressemblent.\n\nOn le fait ?"
    );

    const actions = document.createElement("div");
    actions.className = "quiz-actions";

    const start = document.createElement("button");
    start.type = "button";
    start.className = "primary";
    start.textContent = "Oui, commençons ✨";
    start.addEventListener("click", () => {
      actions.remove();
      addMessage("Oui, commençons ✨", "user");
      startQuiz();
    });

    const later = document.createElement("button");
    later.type = "button";
    later.textContent = "Pas maintenant";
    later.addEventListener("click", () => {
      actions.remove();
      addMessage(
        "Pas de souci ! Dis-moi ce qui t'attire (couleurs, ambiance, silhouette…) et je te guiderai autrement 🌸",
        "bot"
      );
    });

    actions.append(start, later);
    body.appendChild(actions);
  });
}

function startQuiz() {
  quizState = { index: 0, answers: [], scores: {}, active: true };
  addMessage(
    "C'est parti ! Pour chaque question, choisis ce qui te parle le plus 🌸",
    "bot"
  );
  askQuizQuestion();
}

function askQuizQuestion() {
  if (!quizState || !quizState.active) return;

  const question = QUIZ[quizState.index];
  const step = quizState.index + 1;

  addBotCard((body) => {
    const progress = document.createElement("div");
    progress.className = "quiz-progress";

    const label = document.createElement("span");
    label.textContent = `Question ${step} / ${QUIZ.length}`;

    const bar = document.createElement("div");
    bar.className = "quiz-progress-bar";
    bar.setAttribute("role", "progressbar");
    bar.setAttribute("aria-valuemin", "0");
    bar.setAttribute("aria-valuemax", String(QUIZ.length));
    bar.setAttribute("aria-valuenow", String(step));

    const fill = document.createElement("i");
    fill.style.width = `${(step / QUIZ.length) * 100}%`;
    bar.appendChild(fill);
    progress.append(label, bar);

    const title = document.createElement("p");
    title.className = "quiz-question";
    title.textContent = question.title;

    const options = document.createElement("div");
    options.className = "quiz-options";

    question.options.forEach((option) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = option.label;
      button.addEventListener("click", () => {
        body.querySelectorAll(".quiz-options button").forEach((item) => {
          item.disabled = true;
          item.classList.toggle("selected", item === button);
        });
        recordQuizAnswer(question, option);
      });
      options.appendChild(button);
    });

    body.append(progress, title, options);
  });
}

function recordQuizAnswer(question, option) {
  if (!quizState || !quizState.active) return;

  quizState.answers.push({ question: question.title, option: option.label });

  Object.entries(option.weights).forEach(([style, points]) => {
    quizState.scores[style] = (quizState.scores[style] || 0) + points;
  });

  addMessage(option.label, "user");
  quizState.index += 1;

  if (quizState.index < QUIZ.length) {
    setTimeout(askQuizQuestion, 350);
  } else {
    quizState.active = false;
    setTimeout(finishQuiz, 350);
  }
}

function finishQuiz() {
  if (!quizState) return;

  const scored = Object.entries(quizState.scores)
    .filter(([, points]) => points > 0)
    .sort(
      (a, b) =>
        b[1] - a[1] ||
        QUIZ_STYLE_ORDER.indexOf(a[0]) - QUIZ_STYLE_ORDER.indexOf(b[0])
    );

  const top = scored.length ? scored[0][0] : "Lolita";
  const second = scored.length > 1 ? scored[1][0] : null;
  const topInfo = QUIZ_STYLES[top];
  const secondInfo = second ? QUIZ_STYLES[second] : null;
  const answers = quizState.answers.map((answer) => answer.option).join(" · ");

  addBotCard((body) => {
    body.innerHTML = renderMarkdown(
      `**Ton style dominant : ${topInfo.emoji} ${top}**\n\n${topInfo.blurb}`
    );

    if (secondInfo) {
      const alternative = document.createElement("p");
      alternative.className = "quiz-alternative";
      alternative.innerHTML = `À explorer aussi : <strong>${secondInfo.emoji} ${second}</strong> — ${secondInfo.blurb}`;
      body.appendChild(alternative);
    }

    const recap = document.createElement("p");
    recap.className = "quiz-answers";
    recap.textContent = `Tes réponses : ${answers}`;
    body.appendChild(recap);

    const actions = document.createElement("div");
    actions.className = "quiz-actions";

    const shop = document.createElement("button");
    shop.type = "button";
    shop.className = "primary";
    shop.textContent = `Voir les pièces ${top}`;
    shop.addEventListener("click", () => {
      actions.remove();
      closeChat();
      applyStyleFilter(top);
    });
    actions.appendChild(shop);

    if (second) {
      const other = document.createElement("button");
      other.type = "button";
      other.textContent = `Voir ${second}`;
      other.addEventListener("click", () => {
        actions.remove();
        closeChat();
        applyStyleFilter(second);
      });
      actions.appendChild(other);
    }

    const talk = document.createElement("button");
    talk.type = "button";
    talk.textContent = "En parler à DollGuide";
    talk.addEventListener("click", () => {
      actions.remove();
      sendQuizSummary(top, second);
    });
    actions.appendChild(talk);

    const restart = document.createElement("button");
    restart.type = "button";
    restart.className = "ghost";
    restart.textContent = "Recommencer";
    restart.addEventListener("click", () => {
      actions.remove();
      addMessage("On recommence !", "bot");
      startQuiz();
    });
    actions.appendChild(restart);

    body.appendChild(actions);
  });
}

function sendQuizSummary(top, second) {
  if (!quizState) return;

  const answers = quizState.answers.map((answer) => answer.option).join(", ");
  const alternative = second ? ` Peut-être aussi ${second}.` : "";

  sendMessage(
    `J'ai répondu à tes questions : ${answers}. Mon style dominant est ${top}.${alternative} Tu me conseilles quelles pièces de la boutique ?`
  );
}

function applyStyleFilter(style) {
  const option = [...filter.options].find((item) => item.value === style);

  if (option) filter.value = style;
  search.value = "";
  filterProducts();

  document.querySelectorAll(".style-chips button").forEach((chip) => {
    chip.classList.toggle("active", chip.dataset.style === style);
  });

  document.getElementById("boutique").scrollIntoView({ behavior: "smooth" });
}

/* --------------------------------------------------------------------------
   Chat UI
   -------------------------------------------------------------------------- */

function formatTime() {
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date());
  } catch {
    return "Maintenant";
  }
}

function scrollToBottom() {
  requestAnimationFrame(() => {
    messages.scrollTop = messages.scrollHeight;
  });
}

function addMessage(text, who) {
  const message = document.createElement("div");
  message.className = `message ${who}`;

  const body = document.createElement("div");
  body.className = "message-body";

  if (who === "bot") {
    body.innerHTML = renderMarkdown(text);
  } else {
    body.textContent = text;
  }

  const time = document.createElement("small");
  time.textContent = formatTime();

  message.append(body, time);
  messages.appendChild(message);
  scrollToBottom();

  return message;
}

function addTypingIndicator() {
  const typing = document.createElement("div");
  typing.className = "message bot typing";
  typing.setAttribute("role", "status");
  typing.innerHTML = `
    <span class="typing-dots" aria-hidden="true"><i></i><i></i><i></i></span>
    <span class="sr-only">DollGuide est en train d'écrire…</span>
  `;
  messages.appendChild(typing);
  scrollToBottom();
  return typing;
}

function openChat() {
  panel.classList.add("open");
  setTimeout(() => input.focus(), 100);
}

function closeChat() {
  panel.classList.remove("open");
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function sendMessage(rawText) {
  const text = String(rawText || "").trim();
  if (!text || sending) return;

  const quizIntent = detectQuizIntent(text);

  if (quizIntent) {
    document.querySelector(".quick-prompts")?.remove();
    addMessage(text, "user");
    input.value = "";

    if (quizState?.active) {
      addMessage("On termine d'abord le quiz en cours 😊", "bot");
    } else if (quizIntent === "start") {
      startQuiz();
    } else {
      offerQuiz();
    }

    return;
  }

  sending = true;
  sendButton.disabled = true;
  messages.setAttribute("aria-busy", "true");

  document.querySelector(".quick-prompts")?.remove();
  addMessage(text, "user");
  input.value = "";

  const typing = addTypingIndicator();
  const startedAt = performance.now();

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        typeof data.reply === "string" && data.reply.trim()
          ? data.reply
          : `HTTP ${response.status}`
      );
    }

    const reply =
      typeof data.reply === "string" && data.reply.trim()
        ? data.reply
        : "Je n'ai pas de réponse pour le moment.";

    // Keep the typing indicator visible long enough to feel natural.
    const remaining = 600 - (performance.now() - startedAt);
    if (remaining > 0) await wait(remaining);

    typing.remove();
    addMessage(reply, "bot");
  } catch (error) {
    console.error("DollGuide :", error);

    const remaining = 600 - (performance.now() - startedAt);
    if (remaining > 0) await wait(remaining);

    const friendlyMessage =
      error instanceof Error &&
      error.message &&
      !/^HTTP \d+$/.test(error.message)
        ? error.message
        : "Oups, je n'arrive pas à répondre pour l'instant. Réessaie dans un petit moment 🌸";

    typing.remove();
    addMessage(friendlyMessage, "bot");
  } finally {
    sending = false;
    sendButton.disabled = false;
    messages.removeAttribute("aria-busy");
  }
}

launcher.addEventListener("click", openChat);
document.getElementById("open-chat").addEventListener("click", openChat);
document.getElementById("close-chat").addEventListener("click", closeChat);

chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  sendMessage(input.value);
});

document.querySelectorAll(".quick-prompts button").forEach((button) => {
  button.addEventListener("click", () => sendMessage(button.textContent));
});

/* --------------------------------------------------------------------------
   Product catalogue
   -------------------------------------------------------------------------- */

const search = document.getElementById("search");
const filter = document.getElementById("filter");

function filterProducts() {
  const query = search.value.toLowerCase();
  const style = filter.value;
  let shown = 0;

  document.querySelectorAll(".product-card").forEach((card) => {
    let visible =
      card.dataset.name.includes(query) ||
      card.dataset.style.toLowerCase().includes(query);

    if (style) visible = visible && card.dataset.style === style;

    card.style.display = visible ? "" : "none";
    if (visible) shown += 1;
  });

  document.getElementById("empty").hidden = shown !== 0;
}

search.addEventListener("input", filterProducts);
filter.addEventListener("change", filterProducts);

document.querySelectorAll(".style-chips button").forEach((button) => {
  button.addEventListener("click", () => {
    filter.value = button.dataset.style;
    search.value = "";
    filterProducts();
    document
      .getElementById("boutique")
      .scrollIntoView({ behavior: "smooth" });
    document.querySelectorAll(".style-chips button").forEach((chip) => {
      chip.classList.toggle("active", chip === button);
    });
  });
});

document.querySelectorAll(".heart").forEach((button) => {
  button.addEventListener("click", () => {
    button.classList.toggle("liked");
    button.textContent = button.classList.contains("liked") ? "♥" : "♡";
  });
});

document.querySelectorAll(".details").forEach((button) => {
  button.addEventListener("click", () => {
    const card = button.closest(".product-card");
    const title = card.querySelector("h3").textContent;
    const price = card.querySelector(".product-bottom strong").textContent;
    const style = card.dataset.style;
    openChat();
    sendMessage(
      `Je voudrais des informations sur ${title}, ${price}, style ${style}.`
    );
  });
});
