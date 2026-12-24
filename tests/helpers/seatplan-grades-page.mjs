export async function openSeatplanGradesPage() {
  const { installWorkspaceController } = await import('/src/modules/workspace/index.js');
  const { createWorkspaceClient } = await import('/src/modules/workspace/client.js');
  const { createPlanningSeatplanBridge } = await import('/src/app/planning-seatplan-bridge.js');
  const { GRADES_COURSE_SEATPLAN_OPEN_EVENT } = await import('/src/shell/tabs.js');
  const controller = installWorkspaceController(window, { ephemeral: true });
  const { data, operations } = createWorkspaceClient(controller, 'grades');
  const { data: planning } = createWorkspaceClient(controller, 'planning');
  const createHost = () => document.body.appendChild(document.createElement('div'));
  const els = {
    gradesHost: createHost(), seatplanSideHost: createHost(), seatplanMainHost: createHost(), seatplanDialogHost: createHost(),
  };
  const bridge = createPlanningSeatplanBridge({ els, getChromeCollapsed: () => false, rosterStore: { dispatch() {} } });
  window.addEventListener(GRADES_COURSE_SEATPLAN_OPEN_EVENT, (event) => bridge.sendCourseSeatplanContext(event.detail));
  bridge.ensureTabInitialized('grades');
  bridge.ensureTabInitialized('seatplan');
  const gradesFrame = els.gradesHost.querySelector('iframe');
  const seatplanFrame = els.seatplanMainHost.querySelector('iframe');
  gradesFrame.loading = seatplanFrame.loading = 'eager';
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const waitFor = async (message, condition) => {
    const deadline = performance.now() + 8000;
    while (!condition()) {
      if (performance.now() > deadline) throw new Error(message);
      await wait(16);
    }
  };
  await waitFor('Modules did not load', () => gradesFrame.contentWindow.__teachhelperGradesApp?.frame
    && seatplanFrame.contentDocument.querySelector('#app'));
  const grades = gradesFrame.contentWindow.__teachhelperGradesApp.frame;
  const view = seatplanFrame.contentWindow;
  const seatplan = seatplanFrame.contentDocument;
  const seat = (id) => seatplan.querySelector(`[data-seat="${id}"]`);
  const seatName = (id) => seat(id)?.querySelector('.seat-name-lines')?.textContent.trim() || '';
  const moveSeat = async (from, to) => {
    const name = seatName(from);
    const dataTransfer = new view.DataTransfer();
    const drag = (type) => new view.DragEvent(type, { bubbles: true, cancelable: true, dataTransfer });
    seat(from).querySelector('.seat-content').dispatchEvent(drag('dragstart'));
    seat(to).dispatchEvent(drag('drop'));
    await waitFor(`${name} was not moved`, () => seatName(to) === name);
  };
  const createCourse = async (name, firstNames, seatIds) => {
    const courseId = data.createCourse(data.getActiveSchoolYear().id, name);
    await operations.runGradeCourseMutation(courseId, () => {
      const students = data.replaceGradeStudentsForCourse(courseId, firstNames.map((firstName) => ({ firstName })));
      if (!seatIds) return;
      const seats = Object.fromEntries(seatIds.map((seatId, index) => [seatId, students[index] ? String(students[index].id) : null]));
      data.createGradeSeatPlan(courseId, {
        grid: { rows: 10, cols: 10 }, activeSeats: seatIds, seats, preferences: {}, conditions: { teacherDistances: [] },
      });
    });
    return courseId;
  };
  window.seatplanPage = {
    bridge, controller, data, planning, operations, grades, seatplan, view, seat, seatName, moveSeat, createCourse, wait, waitFor,
    setTab: (activeTab) => bridge.applyModuleShellLayout('seatplan', { activeTab }),
    openCourse: (courseId, lesson = null) => (
      operations.withTemporaryGradeCourse(courseId, () => grades.dispatchCourseSeatplanOpen(courseId, lesson))
    ),
    openDialogs: () => [...seatplan.querySelectorAll('dialog[open]')].map((dialog) => dialog.id),
  };
}
