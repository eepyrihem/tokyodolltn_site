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
