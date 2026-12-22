const svg = (shackle) => `
  <svg class="grade-vault-lock-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <rect x="5" y="10.5" width="14" height="10" rx="2.5"/>
    <path d="${shackle}"/>
  </svg>`;

export const GRADE_VAULT_LOCKED_ICON = svg('M8 10.5V7.5a4 4 0 0 1 8 0v3');
export const GRADE_VAULT_UNLOCKED_ICON = svg('M8 10.5V7.5a4 4 0 0 1 7.7-1.5');
