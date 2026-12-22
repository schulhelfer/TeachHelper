import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('grade totals merge into their group headers at fractional scales, including offline', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1400, height: 800, deviceScaleFactor: 1 } });
  await evaluate(async () => {
    const [{ GradesApp }, { WorkspaceStore }] = await Promise.all([
      import('/src/modules/grades/app.js?dom-test'), import('/src/modules/workspace/store.js'),
    ]);
    window.loadGradeStyles = async () => {
      document.head.querySelectorAll('link[rel="stylesheet"]').forEach((link) => link.remove());
      await (await import('/tests/helpers/module-styles.mjs')).loadModuleStyles('grades');
    };
    await window.loadGradeStyles();
    const store = new WorkspaceStore();
    const courseId = store.createCourse(store.getActiveSchoolYear().id, 'Testkurs');
    const structure = store.saveGradeStructure(courseId, [
      { name: 'Bereich A', weight: 50, subcategories: [{ name: 'Teil A', weight: 100 }] },
      { name: 'Bereich B', weight: 50, subcategories: [{ name: 'Teil B', weight: 100 }] },
    ]);
    const [student] = store.replaceGradeStudentsForCourse(courseId, [{ firstName: 'Testperson' }]);
    for (const category of structure.periodCategories.h1) {
      for (const index of [1, 2]) {
        const assessmentId = store.createGradeAssessment(courseId, {
          title: `Leistung ${index}`, mode: 'grade', halfYear: 'h1', categoryId: category.id,
          subcategoryId: category.subcategories[0].id,
        });
        store.setGradeEntry(student.id, assessmentId, 10);
      }
    }
    const app = Object.create(GradesApp.prototype);
    Object.assign(app, {
      store, workspaceClient: { operations: {} }, selectedCourseId: courseId,
      refs: {}, gradeOverviewDisplaySystem: 'points15', gradeOverviewPredicateSuffixes: true,
      gradeCollapsedPeriodKeys: new Set(), gradeCollapsedCategoryKeys: new Set(),
      gradeCollapsedSubcategoryKeys: new Set(), skippedGradeEntries: new Set(),
    });
    const course = store.listCourses(store.getActiveSchoolYear().id).find((item) => item.id === courseId);
    const students = store.listGradeStudents(courseId);
    const groups = store.getGroupedGradeAssessments(courseId);
    app.toggleGradePeriodExpanded(courseId, 'h2');
    const host = document.createElement('div');
    host.style.margin = '24px';
    document.body.replaceChildren(host);
    window.renderGradeHeaders = ({ theme, zoom, collapsed, offset }) => {
      document.documentElement.dataset.theme = theme;
      host.style.zoom = zoom;
      app.gradeCollapsedSubcategoryKeys.clear();
      if (collapsed) {
        const category = structure.periodCategories.h1[0];
        app.toggleGradeSubcategoryExpanded(courseId, category.id, category.subcategories[0].id, 'h1');
      }
      const shell = app.buildGradesMasterTable(course, students, groups, { includeAddColumns: false, showAnnualTotal: false });
      shell.querySelector('table').style.setProperty('--grades-overview-header-offset', `${offset}px`);
      host.replaceChildren(shell);
    };
    window.measureGradeHeaderLines = async (screenshot) => {
      const image = new Image();
      image.src = `data:image/png;base64,${screenshot}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      const scale = canvas.width / window.innerWidth;
      const differs = (x, y, color) => {
        const index = (Math.round(y) * canvas.width + Math.round(x)) * 4;
        return color.some((channel, i) => Math.abs(data[index + i] - channel) > 15);
      };
      const fractions = [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8];
      const measure = (cell, vertical = false) => {
        const rect = cell.getBoundingClientRect();
        const color = getComputedStyle(cell).backgroundColor.match(/\d+/g).slice(0, 3).map(Number);
        const boundary = Math.round((vertical ? rect.right : rect.top) * scale);
        const positions = fractions.map((fraction) => vertical
          ? (rect.top + Math.min(rect.height, 18) * fraction + 3) * scale
          : (rect.left + rect.width * fraction) * scale);
        const offsets = vertical ? [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5] : [-2, -1, 0, 1, 2];
        return Math.max(...offsets.map((offset) => positions.filter((position) => vertical
          ? differs(boundary + offset, position, color)
          : differs(position, boundary + offset, color)).length));
      };
      const summaries = [...host.querySelectorAll('thead th.grade-period-total-head, thead th.grade-category-partial-col, thead th.grade-subcategory-partial-col')];
      return summaries.filter((cell) => cell.nextElementSibling && cell.nextElementSibling.getBoundingClientRect().top === cell.getBoundingClientRect().top)
        .map((cell) => ({
          key: cell.dataset.gradeColumnKey,
          horizontal: measure(cell),
          neighborHorizontal: measure(cell.nextElementSibling),
          vertical: measure(cell, true),
        }));
    };
  });

  const check = async (scenario) => {
    await evaluate.setViewport({ width: 1400, height: 800, deviceScaleFactor: scenario.dpr });
    await evaluate(async (value) => {
      window.renderGradeHeaders(value);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }, scenario);
    const screenshot = await evaluate.captureScreenshot();
    const lines = await evaluate((data) => window.measureGradeHeaderLines(data), screenshot);
    assert.ok(lines.length >= 4, JSON.stringify({ scenario, lines }));
    for (const line of lines) {
      assert.ok(line.horizontal < 5, JSON.stringify({ scenario, line }));
      assert.ok(line.neighborHorizontal >= 5, JSON.stringify({ scenario, line }));
      assert.ok(line.vertical >= 5, JSON.stringify({ scenario, line }));
    }
  };
  await check({ theme: 'dark', zoom: 1, dpr: 1, offset: 0 });
  await check({ theme: 'light', zoom: 0.9, dpr: 1.25, offset: 0 });
  await check({ theme: 'dark', zoom: 1.1, dpr: 2, offset: 9, collapsed: true });

  await evaluate(async () => {
    await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
  });
  await evaluate.setNetworkOffline(true);
  try {
    await evaluate(() => window.loadGradeStyles());
    await check({ theme: 'dark', zoom: 0.9, dpr: 1.25, offset: 0 });
    await check({ theme: 'light', zoom: 1.1, dpr: 2, offset: 9, collapsed: true });
  } finally {
    await evaluate.setNetworkOffline(false);
  }
});
