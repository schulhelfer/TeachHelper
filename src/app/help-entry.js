export function openDialog(dialog) {
  if (!dialog) return;
  if (typeof dialog.showModal === 'function' && !dialog.open) dialog.showModal();
  else dialog.setAttribute('open', '');
}

export function closeDialog(dialog) {
  if (!dialog) return;
  if (dialog.open && typeof dialog.close === 'function') dialog.close();
  else dialog.removeAttribute('open');
}

export function createHelpEntry({ els, onStartTutorial, bindRuntime, reportAppError }) {
  const { helpEntryDialog, helpEntryHelpButton, helpEntryTutorialButton, helpEntryCloseButton } = els;
  let handbook = null;
  let entryId = 0;

  function openEntry() {
    entryId += 1;
    openDialog(helpEntryDialog);
    helpEntryTutorialButton?.focus();
  }

  bindRuntime(helpEntryTutorialButton, 'click', () => {
    closeDialog(helpEntryDialog);
    return onStartTutorial();
  });
  bindRuntime(helpEntryCloseButton, 'click', () => closeDialog(helpEntryDialog));
  bindRuntime(helpEntryHelpButton, 'click', async () => {
    if (helpEntryHelpButton.disabled) return;
    const requestId = entryId;
    helpEntryHelpButton.disabled = true;
    try {
      if (!handbook) {
        const { createHelpCenter } = await import('./help-center.js');
        handbook = createHelpCenter({ els });
      }
      if (requestId !== entryId || !helpEntryDialog.open) return;
      closeDialog(helpEntryDialog);
      handbook.openHelp();
    } catch (error) {
      reportAppError(error, 'Das Handbuch konnte nicht geladen werden. Bitte versuche es erneut.', {
        scope: 'help',
        action: 'open-handbook',
      });
    } finally {
      helpEntryHelpButton.disabled = false;
    }
  });

  return { openEntry };
}
