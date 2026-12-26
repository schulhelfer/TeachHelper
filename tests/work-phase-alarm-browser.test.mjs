import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('der Timer-Alarm endet mit dem Wegklicken und das Mikrofon startet nur einmal', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const html = await fetch('/index.html').then((response) => response.text());
    const fixture = new DOMParser().parseFromString(html, 'text/html');
    document.body.replaceChildren(...fixture.body.childNodes);
    const { createSharedTimerStore } = await import('/src/shared/timer-store.js');
    const { mountWorkPhase } = await import('/src/modules/work-phase/app.js');
    let bells = 0;
    const param = () => ({ setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
    const node = () => ({ connect() {}, disconnect() {}, start() { bells += 1; }, stop() {} });
    class FakeAudioContext {
      state = 'running';
      currentTime = 0;
      destination = {};
      createOscillator() { return { ...node(), frequency: param() }; }
      createGain() { return { ...node(), gain: param() }; }
      createAnalyser() { return { ...node(), fftSize: 0, getByteTimeDomainData() {} }; }
      createMediaStreamSource() { return node(); }
      async close() { this.state = 'closed'; }
    }
    Object.defineProperty(window, 'AudioContext', { configurable: true, value: FakeAudioContext });
    let releaseDevices;
    let availableDevices = [];
    let openedStreams = 0;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        enumerateDevices: () => new Promise((resolve) => { releaseDevices = () => resolve(availableDevices); }),
        async getUserMedia() {
          openedStreams += 1;
          return { getTracks: () => [] };
        },
      },
    });
    const store = createSharedTimerStore();
    const controller = mountWorkPhase({
      doc: document,
      view: window,
      appEl: document.getElementById('app'),
      timerStore: store,
      showMessage() {},
      reportError() {},
    });
    const textarea = document.getElementById('work-order-text');
    const type = (text) => {
      textarea.value = text;
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const setStart = (minutesAgo) => {
      store.replace({ ...store.getState(), startISO: new Date(Date.now() - minutesAgo * 60000).toISOString() });
      controller.render();
    };
    const observe = () => {
      const state = { alarm: store.getState().alarmState, rang: bells > 0 };
      bells = 0;
      return state;
    };
    const durationInput = document.getElementById('work-order-duration');
    const typeDuration = (minutes) => {
      durationInput.value = String(minutes);
      durationInput.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const setDuration = (minutes) => {
      typeDuration(minutes);
      durationInput.dispatchEvent(new Event('change', { bubbles: true }));
    };
    typeDuration(10);
    document.getElementById('timer-work-order-start').click();
    setStart(8);
    observe();
    typeDuration(4);
    const firstDigit = observe();
    setDuration(45);
    const changedWhileRunning = { ...observe(), minutes: store.getState().durationMinutes };
    setDuration(10);
    setStart(11);
    const startButtons = ['timer-work-order-start', 'work-phase-timer-start-collapsed'].map((id) => document.getElementById(id));
    const canStart = () => startButtons.map((button) => !button.disabled);
    const expired = observe();
    type('Während des Alarms');
    const typedWhileRinging = observe();
    document.getElementById('work-order-hint-overlay').click();
    bells = 0;
    type('Nach dem Alarm');
    document.querySelector('[data-timer-seconds-toggle]').click();
    const typedAfterDismissal = observe();
    const startAfterDismissal = canStart();
    setDuration(20);
    const extended = observe();
    const startAfterExtending = canStart();
    setStart(21);
    document.getElementById('work-order-hint-overlay').click();
    startButtons[0].click();
    const restarted = {
      startable: canStart(),
      fullDuration: Date.now() - Date.parse(store.getState().startISO) < 5000,
      minutes: store.getState().durationMinutes,
    };
    observe();
    setStart(21);
    const expiredAgain = observe();
    controller.restorePlanState({
      workOrder: 'Alter Auftrag',
      workOrderDurationMinutes: 10,
      workOrderStartISO: '2025-09-01T08:00:00.000Z',
    });
    const oldPlan = {
      ...observe(),
      overlayVisible: document.getElementById('work-order-hint-overlay').classList.contains('visible'),
      warning: document.getElementById('timer-shell').classList.contains('timer-warning-end'),
    };

    const micStart = document.getElementById('monitor-mic-start');
    const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
    micStart.click();
    releaseDevices();
    await settle();
    const withoutDevice = { openedStreams, startDisabled: micStart.disabled };
    availableDevices = [{ kind: 'audioinput' }];
    micStart.click();
    const startDisabledWhileStarting = micStart.disabled;
    document.getElementById('work-phase-monitor-start-collapsed').click();
    releaseDevices();
    await settle();
    const withDevice = { openedStreams, startDisabledWhileStarting };
    controller.dispose();
    return { firstDigit, changedWhileRunning, expired, typedWhileRinging, typedAfterDismissal, startAfterDismissal, extended, startAfterExtending, restarted, expiredAgain, oldPlan, withoutDevice, withDevice };
  });

  assert.deepEqual(result.firstDigit, { alarm: false, rang: false });
  assert.deepEqual(result.changedWhileRunning, { alarm: false, rang: false, minutes: 45 });
  assert.deepEqual(result.expired, { alarm: true, rang: true });
  assert.equal(result.typedWhileRinging.alarm, true);
  assert.deepEqual(result.typedAfterDismissal, { alarm: false, rang: false });
  assert.deepEqual(result.startAfterDismissal, [true, true]);
  assert.deepEqual(result.extended, { alarm: false, rang: false });
  assert.deepEqual(result.startAfterExtending, [false, false]);
  assert.deepEqual(result.restarted, { startable: [false, false], fullDuration: true, minutes: 20 });
  assert.deepEqual(result.expiredAgain, { alarm: true, rang: true });
  assert.deepEqual(result.oldPlan, { alarm: false, rang: false, overlayVisible: false, warning: false });
  assert.deepEqual(result.withoutDevice, { openedStreams: 0, startDisabled: false });
  assert.deepEqual(result.withDevice, { openedStreams: 1, startDisabledWhileStarting: true });
});
