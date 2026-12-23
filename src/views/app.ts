// The whole app: a bar with the group and the total, tabs for entering and
// for the addresses, then the screen, and the dialog and toast over it. It
// draws in Potok's own look: the page's theme, its icons, its pill buttons
// and cards.

import { html, nothing } from 'lit-html';
import { backToOverview, goOverview, openAddresses, openSettings } from '../store/actions';
import { boot } from '../store/data';
import { canEditAddresses, isEditor, state, update } from '../store/state';
import { addressView } from './address';
import { addressesView } from './addresses';
import { button, confirmDialog, flyers, iconButton, notice, ui } from './common';
import { icon } from './icons';
import { overviewView } from './overview';
import { settingsView } from './settings';

function topBar() {
  const t = ui.t;
  const screen = state.screen;
  const sub = state.dropsLoaded ? `${t('total')}: ${flyers(state.totals.all)}` : '';

  return html`<header class="fl-topbar" id="topbar">
    <div class="fl-topbar-row">
      ${screen.kind === 'address'
        ? iconButton('back', t('back'), backToOverview, { id: 'back', className: 'fl-back' })
        : html`<span class="fl-tile" aria-hidden="true">${icon('flyer', 'size-6')}</span>`}
      <div class="fl-topbar-title">
        <span class="fl-topbar-name" id="group-name">${state.groupName || t('appName')}</span>
        ${sub ? html`<span class="fl-topbar-sub" id="topbar-total">${sub}</span>` : nothing}
      </div>
      <div class="fl-topbar-actions">
        ${isEditor() && screen.kind !== 'settings' ? iconButton('settings', t('settingsTitle'), openSettings, { id: 'open-settings' }) : nothing}
      </div>
    </div>
    ${tabs()}
  </header>`;
}

function tabs() {
  const t = ui.t;
  const screen = state.screen;
  if (!canEditAddresses() || screen.kind === 'settings') return nothing;
  const onAddresses = screen.kind === 'addresses';

  return html`<nav class="fl-tabs" aria-label=${t('appName')}>
    <button type="button" class="fl-tab ${onAddresses ? '' : 'fl-tab-on'}" id="tab-overview" aria-current=${onAddresses ? 'false' : 'page'} @click=${goOverview}>
      ${icon('flyer', 'size-4')}<span>${t('navOverview')}</span>
    </button>
    <button type="button" class="fl-tab ${onAddresses ? 'fl-tab-on' : ''}" id="tab-addresses" aria-current=${onAddresses ? 'page' : 'false'} @click=${openAddresses}>
      ${icon('street', 'size-4')}<span>${t('navAddresses')}</span>
    </button>
  </nav>`;
}

function screenView() {
  const screen = state.screen;
  switch (screen.kind) {
    case 'overview':
      return overviewView();
    case 'address':
      return addressView(screen.id);
    case 'addresses':
      return addressesView();
    case 'settings':
      return settingsView();
  }
}

function phaseView() {
  const t = ui.t;

  switch (state.phase) {
    case 'loading':
      return html`<div class="fl-loading" id="app-loading" role="status">
        <span class="fl-tile fl-pulse" aria-hidden="true">${icon('flyer', 'size-6')}</span>
        <span class="fl-muted">${t('loading')}</span>
      </div>`;
    case 'failed':
      return html`<div class="fl-column">
        ${notice(t('failed'), 'warning', 'app-failed')}
        <div>${button(t('retry'), () => void boot(), { kind: 'secondary', icon: 'reopen', id: 'app-retry' })}</div>
      </div>`;
    case 'outdated':
      return html`<div class="fl-column">${notice(t('outdated'), 'warning', 'app-outdated')}</div>`;
    case 'previewFrame':
      return html`<div class="fl-column">${notice(t('previewFrame'), 'info', 'app-preview')}</div>`;
    case 'denied':
      return html`<div class="fl-column">${notice(t('membersOnly'), 'info', 'app-denied')}</div>`;
    case 'setup':
      return html`<div class="fl-column">
        <div class="fl-empty" id="app-setup">
          <span class="fl-tile" aria-hidden="true">${icon('flyer', 'size-6')}</span>
          <strong>${state.groupName || t('appName')}</strong>
          <span class="fl-muted">${t('setupPending')}</span>
        </div>
      </div>`;
    default:
      return null;
  }
}

function toast() {
  const current = state.toast;
  if (!current) return nothing;
  return html`<div class="fl-toast fl-toast-${current.kind}" role="status" id="fl-toast" @click=${() => update((s) => (s.toast = null))}>
    <span class="fl-toast-icon" aria-hidden="true">${icon(current.kind === 'error' ? 'warning' : 'check', 'size-4')}</span><span>${current.text}</span>
  </div>`;
}

export function appView() {
  const phase = phaseView();
  if (phase) return html`<div class="fl-root"><main class="fl-main">${phase}</main></div>`;

  return html`<div class="fl-root">
    ${topBar()}
    <main class="fl-main">${screenView()}</main>
    ${state.dialog ? confirmDialog() : nothing}${toast()}
  </div>`;
}
