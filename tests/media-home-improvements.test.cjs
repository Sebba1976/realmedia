'use strict';

// Exercise stable app identities, constrained frame times and positions with secondary displays.

const test = require('node:test');
const assert = require('node:assert/strict');
const {validAppId, storeIdFromPath} = require('../electron/windows-apps.cjs');
const {safeSeconds} = require('../electron/media-preview.cjs');
const {normalizeButton, buttonBounds} = require('../electron/home-button.cjs');
const {lookupTitle, yearFromText} = require('../media-artwork.js');

test('Store app identity survives version changes and rejects ambiguous registrations', () => {
  const apps = [{Name: 'Spotify', AppID: 'SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify'}];
  for (const version of ['1.310.2586.0','2.0.1.0']) {
    assert.equal(storeIdFromPath(`C:\\Program Files\\WindowsApps\\SpotifyAB.SpotifyMusic_${version}_x64__zpdnekdrzrea0\\Spotify.exe`, apps), apps[0].AppID);
  }
  assert.equal(storeIdFromPath('C:\\Music\\Spotify.exe', apps), null);
  assert.throws(() => storeIdFromPath('C:\\Program Files\\WindowsApps\\SpotifyAB.SpotifyMusic_1.2.3.4_x64__zpdnekdrzrea0\\Spotify.exe', [...apps, ...apps]), /multiple or missing/);
  assert.equal(validAppId('package_publisher!App'), true);
  assert.equal(validAppId('package!App & calc.exe'), false);
});

test('video seek values are bounded and preserve fractional timestamps', () => {
  assert.equal(safeSeconds(12.345), 12.35);
  for (const value of [-1, Infinity, 'not a number', 604801]) assert.throws(() => safeSeconds(value));
});

test('Home button is constrained to each display work area and honours overrides', () => {
  const area = {x: -1920, y: 100, width: 1920, height: 1040};
  assert.deepEqual(buttonBounds(area, {edge: 'left', offset: 0}), {x: -1920, y: 100, width: 116, height: 48});
  assert.deepEqual(buttonBounds(area, {edge: 'right', offset: 100}), {x: -116, y: 1092, width: 116, height: 48});
  assert.equal(normalizeButton({enabled: false}, {enabled: true, edge: 'left', offset: 25}).enabled, false);
  assert.equal(normalizeButton({offset: 900}).offset, 100);
});

test('online title searches omit episode names, years and release suffixes', () => {
  assert.equal(lookupTitle('Example.Show.S02E03.The.Episode.1080p.WEB-DL', 'series'), 'Example Show');
  assert.equal(lookupTitle('Example Movie (2020) 1080p BluRay', 'movies'), 'Example Movie');
  assert.equal(lookupTitle('1917 (2019) 1080p', 'movies'), '1917');
  assert.equal(lookupTitle('2001 A Space Odyssey (1968)', 'movies'), '2001 A Space Odyssey');
  assert.equal(yearFromText('1917.2019.1080p.mkv'), 2019);
  assert.equal(yearFromText('1917.mkv'), null);
  assert.equal(yearFromText('Movie_2020_1080p.mkv'), 2020);
});
