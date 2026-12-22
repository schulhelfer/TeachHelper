const INPUT_SELECTOR = "input[data-suggestions]";
const VIEWPORT_MARGIN = 8;
const LIST_GAP = 6;
const MAX_LIST_HEIGHT = 336;

let nextListId = 0;

function normalizeSuggestionText(value) {
  return String(value ?? "").trim().toLocaleLowerCase("de");
}

export function filterSuggestions(suggestions, query) {
  const needle = normalizeSuggestionText(query);
  if (!needle) {
    return suggestions;
  }
  const matches = suggestions.filter(({ value, label }) => value && normalizeSuggestionText(label).includes(needle));
  const startsWithNeedle = ({ label }) => normalizeSuggestionText(label).startsWith(needle);
  return [...matches.filter(startsWithNeedle), ...matches.filter((entry) => !startsWithNeedle(entry))];
}

export function installSuggestionInputs(doc) {
  const view = doc.defaultView;
  let activeInput = null;
  let list = null;
  let entries = [];
  let activeIndex = -1;
  let choosing = false;

  function findInput(target) {
    const input = target?.closest?.(INPUT_SELECTOR);
    return input && !input.disabled && !input.readOnly ? input : null;
  }

  function readSuggestions(input) {
    const source = doc.getElementById(input.dataset.suggestions);
    return [...(source?.querySelectorAll("option") || [])].map((option) => ({
      value: option.value,
      label: option.label || option.value
    }));
  }

  function setActiveIndex(index) {
    activeIndex = index;
    [...list.children].forEach((option, optionIndex) => {
      option.classList.toggle("is-active", optionIndex === index);
    });
    const active = list.children[index];
    if (active) {
      activeInput.setAttribute("aria-activedescendant", active.id);
      active.scrollIntoView({ block: "nearest" });
    } else {
      activeInput.removeAttribute("aria-activedescendant");
    }
  }

  function positionList() {
    const rect = activeInput.getBoundingClientRect();
    list.style.minWidth = `${rect.width}px`;
    list.style.maxHeight = `${MAX_LIST_HEIGHT}px`;
    const spaceBelow = view.innerHeight - rect.bottom - LIST_GAP - VIEWPORT_MARGIN;
    const spaceAbove = rect.top - LIST_GAP - VIEWPORT_MARGIN;
    const opensAbove = list.offsetHeight > spaceBelow && spaceAbove > spaceBelow;
    list.style.maxHeight = `${Math.max(0, Math.min(MAX_LIST_HEIGHT, opensAbove ? spaceAbove : spaceBelow))}px`;
    const maxLeft = view.innerWidth - list.offsetWidth - VIEWPORT_MARGIN;
    list.style.left = `${Math.max(VIEWPORT_MARGIN, Math.min(rect.left, maxLeft))}px`;
    list.style.top = `${opensAbove ? rect.top - LIST_GAP - list.offsetHeight : rect.bottom + LIST_GAP}px`;
  }

  function closeList() {
    if (!list) {
      return;
    }
    activeInput.setAttribute("aria-expanded", "false");
    activeInput.removeAttribute("aria-controls");
    activeInput.removeAttribute("aria-activedescendant");
    list.remove();
    list = null;
    activeInput = null;
    entries = [];
    activeIndex = -1;
  }

  function createOption(entry, index, input) {
    const option = doc.createElement("li");
    option.className = "dropdown-option";
    option.id = `${list.id}-${index}`;
    option.setAttribute("role", "option");
    option.setAttribute("aria-selected", String(entry.value === input.value));
    option.textContent = entry.label;
    return option;
  }

  function openList(input, query = "") {
    const matches = filterSuggestions(readSuggestions(input), query);
    if (!matches.length || (query && matches.length === 1 && matches[0].value === input.value)) {
      closeList();
      return;
    }
    if (activeInput !== input) {
      closeList();
      activeInput = input;
      list = doc.createElement("ul");
      list.id = `suggestion-list-${nextListId += 1}`;
      list.className = "dropdown-list";
      list.setAttribute("role", "listbox");
      list.setAttribute("popover", "manual");
      (input.closest("dialog") || doc.body).append(list);
      list.showPopover();
      input.setAttribute("aria-expanded", "true");
      input.setAttribute("aria-controls", list.id);
    }
    entries = matches;
    list.replaceChildren(...entries.map((entry, index) => createOption(entry, index, input)));
    positionList();
    setActiveIndex(-1);
    const selectedIndex = query ? -1 : entries.findIndex((entry) => entry.value === input.value);
    list.children[selectedIndex]?.scrollIntoView({ block: "nearest" });
  }

  function choose(index) {
    const input = activeInput;
    const entry = entries[index];
    closeList();
    input.value = entry.value;
    choosing = true;
    try {
      input.dispatchEvent(new view.Event("input", { bubbles: true }));
      input.dispatchEvent(new view.Event("change", { bubbles: true }));
    } finally {
      choosing = false;
    }
  }

  function handleKeydown(event) {
    const input = findInput(event.target);
    if (!input || event.isComposing) {
      return;
    }
    const isOpen = activeInput === input;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!isOpen) {
        openList(input);
        if (list) {
          const selectedIndex = entries.findIndex((entry) => entry.value === input.value);
          setActiveIndex(Math.max(0, selectedIndex));
        }
        return;
      }
      const step = event.key === "ArrowDown" ? 1 : -1;
      const start = activeIndex < 0 && step < 0 ? 0 : activeIndex;
      setActiveIndex((start + step + entries.length) % entries.length);
      return;
    }
    if (!isOpen) {
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeList();
    } else if (event.key === "Enter") {
      if (activeIndex >= 0) {
        event.preventDefault();
        choose(activeIndex);
      } else {
        closeList();
      }
    } else if (event.key === "Tab") {
      closeList();
    }
  }

  function closeOnOutsideScroll(event) {
    if (list && event.target !== list && event.target !== activeInput) {
      closeList();
    }
  }

  doc.addEventListener("focusin", (event) => {
    const input = findInput(event.target);
    if (!input) {
      return;
    }
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-expanded", "false");
  });
  doc.addEventListener("focusout", (event) => {
    if (event.target === activeInput) {
      closeList();
    }
    if (event.target?.matches?.("input[role='combobox'][aria-autocomplete='list']") && findInput(event.target)) {
      event.target.removeAttribute("role");
      event.target.removeAttribute("aria-autocomplete");
      event.target.removeAttribute("aria-expanded");
    }
  });
  doc.addEventListener("mousedown", (event) => {
    if (list?.contains(event.target)) {
      event.preventDefault();
    }
  });
  doc.addEventListener("click", (event) => {
    if (list?.contains(event.target)) {
      event.preventDefault();
      const index = [...list.children].indexOf(event.target.closest(".dropdown-option"));
      if (index >= 0) {
        choose(index);
      }
      return;
    }
    const input = findInput(event.target);
    if (input && activeInput !== input) {
      openList(input);
    }
  });
  doc.addEventListener("input", (event) => {
    const input = choosing ? null : findInput(event.target);
    if (input) {
      openList(input, input.value);
    }
  });
  doc.addEventListener("keydown", handleKeydown, true);
  doc.addEventListener("close", closeList, true);
  doc.addEventListener("scroll", closeOnOutsideScroll, true);
  view.addEventListener("resize", closeList);
}
