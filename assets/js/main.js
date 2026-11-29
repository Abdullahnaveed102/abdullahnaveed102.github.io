(function () {
  "use strict";

  document.querySelectorAll("[data-year]").forEach(function (element) {
    element.textContent = new Date().getFullYear();
  });

  const citationLinks = document.querySelectorAll("[data-bibtex]");
  if (!citationLinks.length || typeof HTMLDialogElement === "undefined") return;

  const dialog = document.createElement("dialog");
  dialog.id = "citation-dialog";
  dialog.className = "citation-dialog";
  dialog.setAttribute("aria-labelledby", "citation-dialog-title");
  dialog.setAttribute("aria-describedby", "citation-paper-title");
  dialog.innerHTML = `
    <div class="citation-dialog__header">
      <h2 id="citation-dialog-title">BibTeX citation</h2>
      <button type="button" class="citation-dialog__close" autofocus>Close</button>
    </div>
    <p id="citation-paper-title" class="citation-dialog__paper"></p>
    <textarea class="citation-dialog__text" readonly spellcheck="false" rows="12" aria-label="BibTeX citation text"></textarea>
    <div class="citation-dialog__actions">
      <p class="citation-dialog__status" role="status" aria-live="polite" aria-atomic="true"></p>
      <button type="button" class="citation-dialog__copy" disabled>Copy BibTeX</button>
    </div>
    <p class="citation-dialog__error" hidden><a>Open citation file</a></p>
  `;
  document.body.appendChild(dialog);

  const paperTitle = dialog.querySelector(".citation-dialog__paper");
  const citationText = dialog.querySelector("textarea");
  const copyButton = dialog.querySelector(".citation-dialog__copy");
  const status = dialog.querySelector(".citation-dialog__status");
  const errorLink = dialog.querySelector(".citation-dialog__error");
  let activeLink;
  let request;

  citationLinks.forEach(function (link) {
    link.setAttribute("aria-haspopup", "dialog");
    link.setAttribute("aria-controls", dialog.id);
    link.addEventListener("click", async function (event) {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      activeLink = link;
      if (request) request.abort();
      const currentRequest = new AbortController();
      request = currentRequest;

      paperTitle.textContent = link.closest(".visual-entry").querySelector(".entry-title").textContent;
      citationText.value = "";
      citationText.setAttribute("aria-busy", "true");
      copyButton.disabled = true;
      copyButton.textContent = "Copy BibTeX";
      status.textContent = "Loading citation…";
      errorLink.hidden = true;
      errorLink.querySelector("a").href = link.href;
      dialog.showModal();
      document.documentElement.classList.add("citation-modal-open");

      try {
        const response = await fetch(link.href, { signal: currentRequest.signal });
        if (!response.ok) throw new Error("Citation unavailable");
        const text = await response.text();
        if (!/^\s*@\w+\s*[{(]/.test(text)) throw new Error("Invalid citation");
        if (currentRequest.signal.aborted) return;
        citationText.value = text;
        copyButton.disabled = false;
        status.textContent = "Select the text or use the copy button.";
      } catch (error) {
        if (currentRequest.signal.aborted) return;
        status.textContent = "The citation could not load. Please close and try again, or open the file below.";
        errorLink.hidden = false;
      } finally {
        if (request === currentRequest) citationText.removeAttribute("aria-busy");
      }
    });
  });

  copyButton.addEventListener("click", async function () {
    const currentRequest = request;
    copyButton.disabled = true;
    try {
      await navigator.clipboard.writeText(citationText.value);
      if (!dialog.open || request !== currentRequest) return;
      copyButton.textContent = "Copied!";
      status.textContent = "Citation copied to clipboard.";
    } catch (error) {
      if (!dialog.open || request !== currentRequest) return;
      citationText.focus();
      citationText.select();
      status.textContent = "Automatic copying is unavailable. The citation is selected; use your device’s Copy command.";
    } finally {
      if (dialog.open && request === currentRequest) copyButton.disabled = false;
    }
  });

  dialog.querySelector(".citation-dialog__close").addEventListener("click", function () {
    dialog.close();
  });

  function isOutside(event) {
    const bounds = dialog.getBoundingClientRect();
    return event.target === dialog && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom);
  }
  let pressedOutside = false;
  dialog.addEventListener("pointerdown", function (event) {
    pressedOutside = isOutside(event);
  });
  dialog.addEventListener("click", function (event) {
    if (pressedOutside && isOutside(event)) dialog.close();
    pressedOutside = false;
  });

  dialog.addEventListener("close", function () {
    if (request) request.abort();
    document.documentElement.classList.remove("citation-modal-open");
    if (activeLink && activeLink.isConnected) activeLink.focus({ preventScroll: true });
  });
})();
