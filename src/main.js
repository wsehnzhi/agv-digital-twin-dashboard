import './style.css';
import { icon } from './icons.js';
import { createViewport } from './viewports.js';
import { batchParts } from './machine-kit.js';
import { storageCell } from './storage-cell.js';
import { curingCell } from './curing-cell.js';
import { panoramaCell } from './panorama.js';
import { prepCell } from './production-cells.js';

for (const element of document.querySelectorAll('[data-icon]')) {
  element.innerHTML = icon(element.dataset.icon);
}

const zones = [
  { key: 'warehouse', camera: [0, .2, 1], model: storageCell, deck: [566, 364] },
  { key: 'hotpress', camera: [0, .18, 1], model: curingCell, deck: [590, 320] },
  { key: 'prep', camera: [0, .2, 1], model: prepCell, deck: [580, 376] },
  { key: 'overview', camera: [-.29, .327, 1], model: panoramaCell, deck: [608, 248, 86] },
];

const dialog = document.querySelector('#scene-dialog');
const dialogView = dialog.querySelector('.dialog-view');
const dialogTitle = dialog.querySelector('#dialog-title');
let expanded;

function connectDialog(card, view) {
  const arrow = card.querySelector('.scene-control');
  const canvas = view.stage.querySelector('canvas');

  function open(event) {
    if (expanded) return;
    dialog.dataset.expandedZone = card.dataset.zone;
    dialogTitle.textContent = card.querySelector('h2').textContent;
    const placeholder = document.createElement('div');
    placeholder.className = 'viewport';
    placeholder.setAttribute('aria-hidden', 'true');
    view.stage.replaceWith(placeholder);
    expanded = { trigger: event.currentTarget, view, placeholder };
    dialogView.append(view.stage);
    dialog.showModal();
    canvas.focus();
  }

  arrow.addEventListener('click', open);
}

dialog.addEventListener('close', () => {
  if (!expanded) return;
  const { trigger, view, placeholder } = expanded;
  placeholder.replaceWith(view.stage);
  trigger.focus();
  expanded = undefined;
});

dialog.querySelector('#dialog-reset').addEventListener('click', () => expanded?.view.reset());

for (const zone of zones) {
  const card = document.querySelector('[data-zone="' + zone.key + '"]');
  const status = card.querySelector('.scene-status');
  try {
    const view = createViewport(card, zone.camera);
    connectDialog(card, view);
    const updates = [];
    zone.model(view.root, updates);
    batchParts(view.root);
    view.finish({ update: seconds => updates.forEach(update => update(seconds)) }, zone.deck);
  } catch (err) {
    console.error('Could not initialize WebGL:', zone.key, err);
    status.textContent = '当前浏览器无法显示 3D 场景。';
    status.hidden = false;
    card.querySelector('.scene-control').disabled = true;
    card.querySelector('.reset-view')?.setAttribute('hidden', '');
  }
}
