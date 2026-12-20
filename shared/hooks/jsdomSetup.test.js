import './jsdomSetup.js';
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';

describe('jsdomSetup', () => {
  test('window・document・navigatorをlocalhostのjsdomとして用意する', () => {
    assert.equal(window.location.href, 'http://localhost/');
    assert.equal(document, window.document);
    assert.equal(navigator, window.navigator);
    assert.equal(typeof document.createElement, 'function');
  });

  test('localStorage・sessionStorageが読み書きでき、互いに混ざらない', () => {
    localStorage.setItem('probe', 'local');
    sessionStorage.setItem('probe', 'session');
    assert.equal(localStorage.getItem('probe'), 'local');
    assert.equal(sessionStorage.getItem('probe'), 'session');
    localStorage.removeItem('probe');
    sessionStorage.removeItem('probe');
  });

  test('Eventをjsdom側のコンストラクタで置き換え、dispatchできる', () => {
    assert.equal(Event, window.Event);
    let received = null;
    document.addEventListener('probe-event', (event) => { received = event.type; }, { once: true });
    document.dispatchEvent(new Event('probe-event'));
    assert.equal(received, 'probe-event');
  });
});
