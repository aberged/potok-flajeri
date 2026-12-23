// For editors: which roles see the counts, enter flyers, keep the addresses
// and see the history. Saving writes the config, and with it the rules Potok
// checks every read and write against.

import { html, nothing } from 'lit-html';
import { PERMISSIONS, type Permission } from '../model/config';
import { backToOverview, changeSettings, saveSettings } from '../store/actions';
import { state } from '../store/state';
import { button, card, cardHead, notice, rolePicker, ui } from './common';

const WORDS: Record<Permission, { label: 'permRead' | 'permEnter' | 'permAddresses' | 'permHistory'; hint: 'permReadHint' | 'permEnterHint' | 'permAddressesHint' | 'permHistoryHint' }> = {
  read: { label: 'permRead', hint: 'permReadHint' },
  enter: { label: 'permEnter', hint: 'permEnterHint' },
  addresses: { label: 'permAddresses', hint: 'permAddressesHint' },
  history: { label: 'permHistory', hint: 'permHistoryHint' },
};

export function settingsView() {
  const draft = state.settingsDraft;
  if (!draft) return nothing;
  const t = ui.t;
  const dirty = JSON.stringify(draft) !== JSON.stringify(state.settings);
  const busy = state.busy.settings === true;

  return html`<div class="fl-column" id="settings">
    <h2 class="fl-section-title">${t('settingsTitle')}</h2>
    ${state.fresh ? notice(t('setupHint'), 'info', 'settings-fresh') : nothing}

    ${card(
      html`${cardHead(t('rolesTitle'), 'people')}
        ${PERMISSIONS.map(
          (permission) => html`<div class="fl-permission" id="permission-${permission}">
            <span class="fl-label">${t(WORDS[permission].label)}</span>
            <span class="fl-hint">${t(WORDS[permission].hint)}</span>
            ${rolePicker(`settings-${permission}`, draft.roles[permission], (keys) => changeSettings((s) => (s.roles[permission] = keys)))}
          </div>`,
        )}
        <p class="fl-hint">${t('rolesHint')}</p>`,
      { id: 'settings-roles' },
    )}
    ${notice(t('historyNote'), 'info', 'history-note')}

    <div class="fl-actions fl-sticky-actions">
      ${dirty ? html`<span class="fl-hint fl-grow" id="settings-unsaved">${t('unsavedSettings')}</span>` : html`<span class="fl-grow"></span>`}
      ${state.fresh ? nothing : button(t('cancel'), backToOverview, { kind: 'text', id: 'settings-cancel', disabled: busy })}
      ${button(t('save'), () => void saveSettings(), { kind: 'primary', icon: 'check', id: 'settings-save', busy, disabled: !dirty && !state.fresh })}
    </div>
  </div>`;
}
