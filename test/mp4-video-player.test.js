/* eslint-disable no-underscore-dangle, no-unused-expressions */
import {
  assert,
  aTimeout,
  expect,
  fixture,
  oneEvent
} from '@open-wc/testing';
import sinon from 'sinon';
import '../mp4-video-player';
import {
  pressSpace,
  pressAndReleaseKeyOn,
  click,
  dblClick
} from './Interactions';

const P_KEY = 80;
const M_KEY = 77;
const F_KEY = 70;
const LEFT_ARROW = 37;
const RIGHT_ARROW = 39;
const UP_ARROW = 38;
const DOWN_ARROW = 40;

const assertComputed = (node, expected, property) => {
  const actual = getComputedStyle(node).getPropertyValue(property).trim();
  assert.equal(expected, actual);
};

const createStub = (target, func) => sinon.stub(target, func);

let player;
let playStub;
let pauseStub;
let enterFullscreenStub;
let exitFullscreenStub;
let updateCurrentTimeStub;
let updateCurrentVolumeStub;

setup(async () => {
  player = await fixture(`
    <mp4-video-player
      auto-play
      loop
      poster="../player-screenshot.png"
      src="../assets/sample.mp4"
      skipBy=10
      timeline-preview>
    </mp4-video-player>
  `);
  playStub = createStub(player, 'play');
  pauseStub = createStub(player, 'pause');
  enterFullscreenStub = createStub(player, '_enterFullscreen');
  exitFullscreenStub = createStub(player, '_exitFullscreen');
  updateCurrentTimeStub = createStub(player, '_updateCurrentTime');
  updateCurrentVolumeStub = createStub(player, '_updateCurrentVolume');
  playStub.returns(Promise.resolve('Played'));
  pauseStub.returns(Promise.resolve('Paused'));
  enterFullscreenStub.returns(Promise.resolve('Enter Fullscreen'));
  exitFullscreenStub.returns(Promise.resolve('Exit Fullscreen'));
});

suite('player props', () => {
  test('poster path can be set', () => {
    const { poster } = player;
    expect(poster).not.to.be.undefined;
    expect(poster).to.be.an('string');
  });

  test('src can be set', () => {
    const { src } = player;
    expect(src).not.to.be.undefined;
    expect(src).to.be.an('string');
  });

  test('skipBy prop can be set', () => {
    const { skipBy } = player;
    expect(skipBy).not.to.be.undefined;
    expect(skipBy).to.be.an('number');
  });

  test('timelinePreview prop can be set', () => {
    const { timelinePreview } = player;
    expect(timelinePreview).not.to.be.undefined;
    expect(timelinePreview).to.be.an('boolean');
  });

  test('autoPlay prop can be set', () => {
    const { autoPlay } = player;
    expect(autoPlay).not.to.be.undefined;
    expect(autoPlay).to.be.an('boolean');
  });

  test('loop prop can be set', () => {
    const { loop } = player;
    expect(loop).not.to.be.undefined;
    expect(loop).to.be.an('boolean');
  });
});

suite('player event listeners', () => {
  test('fires play event', async () => {
    await aTimeout(0);
    setTimeout(() => player.fireEvent('play'));
    const event = await oneEvent(player, 'play');
    expect(event.detail.currentTime).not.to.be.undefined;
  });

  test('fires pause event', async () => {
    await aTimeout(0);
    setTimeout(() => player.fireEvent('pause'));
    const event = await oneEvent(player, 'pause');
    expect(event.detail.currentTime).not.to.be.undefined;
  });

  test('fires ended event', async () => {
    await aTimeout(0);
    setTimeout(() => player.fireEvent('ended'));
    const event = await oneEvent(player, 'ended');
    expect(event.detail.currentTime).not.to.be.undefined;
  });

  test('fires enterFullscreen event', async () => {
    await aTimeout(0);
    setTimeout(() => player.fireEvent('enterFullscreen'));
    const event = await oneEvent(player, 'enterFullscreen');
    expect(event.detail.currentTime).not.to.be.undefined;
  });

  test('fires exitFullscreen event', async () => {
    await aTimeout(0);
    setTimeout(() => player.fireEvent('exitFullscreen'));
    const event = await oneEvent(player, 'exitFullscreen');
    expect(event.detail.currentTime).not.to.be.undefined;
  });

  test('fires timeUpdated event', async () => {
    await aTimeout(0);
    setTimeout(() => player.fireEvent('timeUpdated'));
    const event = await oneEvent(player, 'timeUpdated');
    expect(event.detail.currentTime).not.to.be.undefined;
  });

  test('fires volumeChange event', async () => {
    setTimeout(() => player.fireEvent('volumeChange'));
    const event = await oneEvent(player, 'volumeChange');
    expect(event.detail.volume).not.to.be.undefined;
  });
});

suite('toggling functionality', () => {
  test('toggle play', async () => {
    await aTimeout(0);
    player.play = () => Promise.resolve();
    player.pause = () => Promise.resolve();
    const playSpy = sinon.spy(player, 'play');
    const pauseSpy = sinon.spy(player, 'pause');

    player._togglePlay();

    expect(player.playing).to.equal(true);
    assert(playSpy.calledOnce);

    player._togglePlay();

    expect(player.playing).to.equal(false);
    assert(pauseSpy.calledOnce);
  });

  test('toggle mute', async () => {
    await aTimeout(0);
    const prevVolume = player.volume;
    player._toggleMute();
    expect(player.muted).to.equal(true);
    expect(player.volume).to.equal(0);
    player._toggleMute();
    expect(player.muted).to.equal(false);
    expect(player.volume).to.equal(prevVolume);
  });

  test('toggle fullscreen', async () => {
    await aTimeout(0);
    player._enterFullscreen = () => Promise.resolve();
    player._exitFullscreen = () => Promise.resolve();
    const enterSpy = sinon.spy(player, '_enterFullscreen');
    const exitSpy = sinon.spy(player, '_exitFullscreen');

    player._toggleFullscreen();

    expect(player.fullscreen).to.equal(true);
    assert(enterSpy.calledOnce);

    player._toggleFullscreen();

    expect(player.fullscreen).to.equal(false);
    assert(exitSpy.calledOnce);
  });

  test('toggle picture-in-picture', async () => {
    await aTimeout(0);
    const video = player.shadowRoot.querySelector('#video_player');
    video.requestPictureInPicture = () => Promise.resolve();
    const requestPIP = sinon.spy(video, 'requestPictureInPicture');
    player._togglePictureInPicture();
    assert(requestPIP.calledOnce);
  });
});

suite('click events', () => {
  test('click large play button', async () => {
    await aTimeout(0);
    const largePlayBtn = player.shadowRoot.querySelector('.large-btn');
    click(largePlayBtn);
    sinon.assert.calledOnce(playStub);
  });

  test('double clicking player toggles fullscreen', async () => {
    await aTimeout(0);
    const video = player._getShadowElementById('video_player');
    dblClick(video);
    sinon.assert.calledOnce(enterFullscreenStub);
    dblClick(video);
    sinon.assert.calledOnce(exitFullscreenStub);
  });
});

suite('player shortcuts', () => {
  test('space bar calls "_togglePlay()"', async () => {
    await aTimeout(0);
    pressSpace(window);

    expect(player.playing).to.equal(true);
    sinon.assert.calledOnce(playStub);

    pressSpace(window);

    expect(player.playing).to.equal(false);
    sinon.assert.calledOnce(pauseStub);
  });

  test('p key calls "_togglePlay()"', async () => {
    await aTimeout(0);
    pressAndReleaseKeyOn(window, P_KEY);

    expect(player.playing).to.equal(true);
    sinon.assert.calledOnce(playStub);

    pressAndReleaseKeyOn(window, P_KEY);

    expect(player.playing).to.equal(false);
    sinon.assert.calledOnce(pauseStub);
  });

  test('m key calls "_toggleMute()"', async () => {
    await aTimeout(0);
    const prevVolume = player.volume;
    pressAndReleaseKeyOn(window, M_KEY);
    expect(player.volume).to.equal(0);
    pressAndReleaseKeyOn(window, M_KEY);
    expect(player.volume).to.equal(prevVolume);
  });

  test('f key calls "_toggleFullscreen()"', async () => {
    await aTimeout(0);
    pressAndReleaseKeyOn(window, F_KEY);

    expect(player.fullscreen).to.equal(true);
    sinon.assert.calledOnce(enterFullscreenStub);

    pressAndReleaseKeyOn(window, F_KEY);

    expect(player.fullscreen).to.equal(false);
    sinon.assert.calledOnce(exitFullscreenStub);
  });

  test('left arrow key calls "_updateCurrentTime()"', () => {
    pressAndReleaseKeyOn(window, LEFT_ARROW);
    sinon.assert.calledOnce(updateCurrentTimeStub);
  });

  test('right arrow key calls "_updateCurrentTime()"', () => {
    pressAndReleaseKeyOn(window, RIGHT_ARROW);
    sinon.assert.calledOnce(updateCurrentTimeStub);
  });

  test('up arrow key calls "_updateCurrentVolume()"', () => {
    pressAndReleaseKeyOn(window, UP_ARROW);
    sinon.assert.calledOnce(updateCurrentVolumeStub);
  });

  test('down arrow key calls "_updateCurrentVolume()"', () => {
    pressAndReleaseKeyOn(window, DOWN_ARROW);
    sinon.assert.calledOnce(updateCurrentVolumeStub);
  });
});

suite('player styling', () => {
  test('CSS properties are being applied..', () => {
    player.updateStyles({
      '--video-font-family': 'Times New Roman',
      '--video-title-color': 'red',
      '--video-track-bar-color': 'blue',
      '--video-track-fill-color': 'green',
      '--video-thumb-color': 'yellow',
      '--video-time-preview-background-color': 'orange',
      '--video-menu-background-color': 'pink',
      '--video-menu-item-color': 'Cyan',
      '--video-menu-item-icon-color': 'DarkViolet',
      '--video-tooltip-background-color': 'Magenta',
      '--video-large-play-button-color': 'Azure',
      '--video-pulse-icon-color': 'LightSteelBlue'
    });

    const timeElapsed = player.shadowRoot.querySelector('.time-elapsed');
    assertComputed(timeElapsed, 'Times New Roman', '--video-font-family');

    const title = player.shadowRoot.querySelector('.title');
    assertComputed(title, 'red', '--video-title-color');

    const trackFill = player.shadowRoot.querySelector('.fill');
    assertComputed(trackFill, 'green', '--video-track-fill-color');

    const trackThumb = player.shadowRoot.querySelector('.thumb');
    assertComputed(trackThumb, 'yellow', '--video-thumb-color');

    const timePreview = player.shadowRoot.querySelector('.thumb');
    assertComputed(timePreview, 'orange', '--video-time-preview-background-color');

    const menu = player.shadowRoot.querySelector('.dropdown-menu');
    assertComputed(menu, 'pink', '--video-menu-background-color');

    const menuItem = player.shadowRoot.querySelector('.menu-item');
    assertComputed(menuItem, 'Cyan', '--video-menu-item-color');

    const menuItemIcon = player.shadowRoot.querySelector('.menu-item iron-icon');
    assertComputed(menuItemIcon, 'DarkViolet', '--video-menu-item-icon-color');

    const tooltip = player.shadowRoot.querySelector('.tooltip');
    assertComputed(tooltip, 'Magenta', '--video-tooltip-background-color');

    const largePlayBtn = player.shadowRoot.querySelector('.tooltip');
    assertComputed(largePlayBtn, 'Azure', '--video-large-play-button-color');

    const forwardPulse = player.shadowRoot.querySelector('#forward_pulse');
    assertComputed(forwardPulse, 'LightSteelBlue', '--video-pulse-icon-color');

    const replayPulse = player.shadowRoot.querySelector('#replay_pulse');
    assertComputed(replayPulse, 'LightSteelBlue', '--video-pulse-icon-color');
  });
});

suite('settings menu controls', () => {
  test('request Picture-In-Picture', () => {
    const video = player._getShadowElementById('video_player');
    video.requestPictureInPicture = () => Promise.resolve();
    const spyPIP = sinon.spy(video, 'requestPictureInPicture');
    player._togglePictureInPicture();
    assert(spyPIP.calledOnce);
  });

  test('request Captions');
});
