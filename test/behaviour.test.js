/*
 * Describes what the player does, independent of how it is built. These tests
 * only use the public API and the rendered elements, never the private methods,
 * so that the same file can run against the Polymer and the Lit versions.
 *
 * Playback is simulated because some of the browsers cannot decode MP4.
 */
/* eslint-disable no-unused-expressions */
import { aTimeout, expect, fixture } from '@open-wc/testing';
import sinon from 'sinon';
import '../mp4-video-player';
import {
  click,
  dblClick,
  keyboardEventFor,
  makeMouseEvent,
  pressAndReleaseKeyOn
} from './Interactions';

const DURATION = 120;
const KEYS = {
  space: 32, p: 80, m: 77, f: 70, left: 37, up: 38, right: 39, down: 40
};
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

let windowListeners;
let restores;

const settled = () => aTimeout(0);
const find = (player, selector) => player.shadowRoot.querySelector(selector);
const isShown = (element) => !!element && element.getBoundingClientRect().width > 0;
const textOf = (element) => element.textContent.replace(/\s+/g, ' ').trim();
const menuItem = (player, text) => [...player.shadowRoot.querySelectorAll('.menu-item')]
  .find((item) => textOf(item) === text);

/* Replace a built-in property for the length of one test. */
const override = (target, name, value) => {
  const original = Object.getOwnPropertyDescriptor(target, name);
  Object.defineProperty(target, name, { value, configurable: true, writable: true });
  restores.push(() => {
    if (original) Object.defineProperty(target, name, original);
    else delete target[name]; // eslint-disable-line no-param-reassign
  });
};

/* Replace the parts of the video element that need a real video. */
const fakePlayback = (video) => {
  let currentTime = 0;
  Object.defineProperties(video, {
    duration: { get: () => DURATION },
    currentTime: {
      get: () => currentTime,
      set: (value) => { currentTime = value; }
    },
    play: { value: sinon.stub().resolves() },
    pause: { value: sinon.stub() },
    requestPictureInPicture: { value: sinon.stub().resolves() }
  });
};

const createPlayer = async (attributes = '', { metadata = true } = {}) => {
  const player = await fixture(`<mp4-video-player style="width: 640px; height: 360px" ${attributes}></mp4-video-player>`);
  const video = find(player, 'video');
  fakePlayback(video);
  player.requestFullscreen = sinon.stub().resolves();
  if (metadata) video.dispatchEvent(new Event('loadedmetadata'));
  await settled();
  return { player, video };
};

const press = async (key) => {
  pressAndReleaseKeyOn(window, KEYS[key]);
  await settled();
};

/* Record the events of one type that the player fires. */
const record = (player, type) => {
  const events = [];
  player.addEventListener(type, (event) => events.push(event));
  return events;
};

/* The point where the middle of a slider's thumb sits at a fraction of its range. */
const pointOn = (player, prefix, fraction) => {
  const slider = find(player, `#${prefix}track_slider`).getBoundingClientRect();
  const thumb = find(player, `#${prefix}track_thumb`).getBoundingClientRect();
  return {
    x: slider.left + thumb.width / 2 + fraction * (slider.width - thumb.width),
    y: slider.top + slider.height / 2
  };
};

/* Not every browser has TouchEvent, so add the fields that the player reads. */
const touch = (type, target, { x } = { x: 0 }) => {
  const event = new Event(type, { bubbles: true, cancelable: true, composed: true });
  event.touches = type === 'touchend' ? [] : [{ pageX: x, pageY: 0 }];
  target.dispatchEvent(event);
  return event;
};

/*
 * Run something whose errors the browser reports on window instead of throwing,
 * without the test runner counting them as failures of its own.
 */
const hideReportedErrors = (action) => {
  const { onerror } = window;
  const hide = (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  window.onerror = null;
  window.addEventListener('error', hide, true);
  try {
    return action();
  } finally {
    window.removeEventListener('error', hide, true);
    window.onerror = onerror;
  }
};

const thumbFraction = (player, prefix) => {
  const slider = find(player, `#${prefix}track_slider`).getBoundingClientRect();
  const thumb = find(player, `#${prefix}track_thumb`).getBoundingClientRect();
  return (thumb.left - slider.left) / (slider.width - thumb.width);
};

/*
 * A bug that exists today. The body describes the correct behaviour and has to
 * fail. Once the bug is fixed this test fails, as a prompt to change `knownBug`
 * to `test`. Any error other than a failed assertion is still reported.
 */
const knownBug = (name, body) => {
  test(`known bug, expected to fail: ${name}`, async () => {
    let failure;
    try {
      await body();
    } catch (error) {
      failure = error;
    }
    if (!failure) {
      throw new Error('This bug appears to be fixed. Change `knownBug` to `test`.');
    }
    if (failure.name !== 'AssertionError') throw failure;
  });
};

setup(() => {
  restores = [];
  windowListeners = [];
  // A removed player keeps its window listeners (THU-127), so without this the
  // players from earlier tests would also respond to key presses.
  const { addEventListener } = window;
  override(window, 'addEventListener', function add(type, ...rest) {
    if (type === 'keydown' || type === 'resize') windowListeners.push([type, ...rest]);
    return addEventListener.call(this, type, ...rest);
  });
  override(document, 'exitFullscreen', sinon.stub().resolves());
});

teardown(() => {
  windowListeners.forEach((listener) => window.removeEventListener(...listener));
  restores.reverse().forEach((restore) => restore());
  sinon.restore();
});

suite('properties', () => {
  test('have default values', async () => {
    const player = await fixture('<mp4-video-player></mp4-video-player>');
    expect(player.title).to.be.undefined;
    expect(player.src).to.be.undefined;
    expect(player.poster).to.be.undefined;
    expect(!!player.autoPlay).to.be.false;
    expect(!!player.loop).to.be.false;
    expect(!!player.duration).to.be.false;
    expect(player.volume).to.equal(0.5);
    expect(player.time).to.equal(0);
    expect(player.skipBy).to.equal(5);
    // The README says that the default is false.
    expect(player.timelinePreview).to.be.true;
    expect(player.playing).to.be.false;
    expect(player.ended).to.be.false;
    expect(player.muted).to.be.false;
    expect(player.fullscreen).to.be.false;
    expect(player.touchDevice).to.be.false;
  });

  test('title is shown above the video', async () => {
    const { player } = await createPlayer();
    player.title = 'Holiday';
    await settled();
    expect(textOf(find(player, '#video_title'))).to.equal('Holiday');
  });

  test('src, poster, autoPlay and loop are passed to the video', async () => {
    const { player, video } = await createPlayer();
    player.src = 'data:video/mp4;base64,';
    player.poster = '../player-screenshot.png';
    player.autoPlay = true;
    player.loop = true;
    await settled();
    expect(video.getAttribute('src')).to.equal('data:video/mp4;base64,');
    expect(video.getAttribute('poster')).to.equal('../player-screenshot.png');
    expect(video.autoplay).to.be.true;
    expect(video.loop).to.be.true;

    player.autoPlay = false;
    player.loop = false;
    await settled();
    expect(video.autoplay).to.be.false;
    expect(video.loop).to.be.false;
  });

  test('volume changes the volume of the video and moves the slider', async () => {
    const { player, video } = await createPlayer();
    player.volume = 0.25;
    await settled();
    expect(video.volume).to.equal(0.25);
    expect(thumbFraction(player, 'volume_')).to.be.closeTo(0.25, 0.01);
  });

  test('time moves the timeline', async () => {
    const { player } = await createPlayer();
    player.time = DURATION / 4;
    await settled();
    expect(thumbFraction(player, '')).to.be.closeTo(0.25, 0.01);
  });

  test('duration is set when the metadata has loaded', async () => {
    const { player } = await createPlayer();
    expect(player.duration).to.equal(DURATION);
    expect(textOf(find(player, '#total_duration'))).to.equal('2:00');
  });

  test('muted follows the volume', async () => {
    const { player } = await createPlayer();
    player.volume = 0;
    await settled();
    expect(player.muted).to.be.true;
    player.volume = 0.1;
    await settled();
    expect(player.muted).to.be.false;
  });

  ['duration', 'playing', 'muted', 'ended', 'fullscreen', 'touchDevice'].forEach((name) => {
    test(`${name} is read-only`, async () => {
      const { player } = await createPlayer();
      const before = player[name];
      try {
        player[name] = name === 'duration' ? 1 : true;
      } catch (error) {
        // Either ignoring the value or throwing is fine.
        expect(error).to.be.an.instanceof(TypeError);
      }
      await settled();
      expect(player[name]).to.equal(before);
    });
  });
});

suite('attributes', () => {
  [
    ['title="Holiday"', 'title', 'Holiday'],
    ['src="data:video/mp4;base64,"', 'src', 'data:video/mp4;base64,'],
    ['poster="../player-screenshot.png"', 'poster', '../player-screenshot.png'],
    ['auto-play', 'autoPlay', true],
    ['loop', 'loop', true],
    ['timeline-preview', 'timelinePreview', true],
    ['volume="0.2"', 'volume', 0.2],
    ['time="30"', 'time', 30],
    ['skip-by="10"', 'skipBy', 10]
  ].forEach(([attribute, name, expected]) => {
    test(`${attribute.split('=')[0]} sets ${name}`, async () => {
      const { player } = await createPlayer(attribute);
      expect(player[name]).to.equal(expected);
    });
  });

  test('playing and ended are reflected', async () => {
    const { player, video } = await createPlayer();
    expect(player.hasAttribute('playing')).to.be.false;
    expect(player.hasAttribute('ended')).to.be.false;

    player.play();
    await settled();
    expect(player.hasAttribute('playing')).to.be.true;

    video.dispatchEvent(new Event('ended'));
    await settled();
    expect(player.hasAttribute('playing')).to.be.false;
    expect(player.hasAttribute('ended')).to.be.true;
  });

  test('fullscreen is reflected', async () => {
    const { player } = await createPlayer();
    expect(player.hasAttribute('fullscreen')).to.be.false;
    await press('f');
    expect(player.hasAttribute('fullscreen')).to.be.true;
    await press('f');
    expect(player.hasAttribute('fullscreen')).to.be.false;
  });

  test('timeline-preview is reflected', async () => {
    const { player } = await createPlayer();
    expect(player.hasAttribute('timeline-preview')).to.be.true;
    player.timelinePreview = false;
    await settled();
    expect(player.hasAttribute('timeline-preview')).to.be.false;
  });
});

suite('methods', () => {
  test('play and pause control the video', async () => {
    const { player, video } = await createPlayer();
    player.play();
    await settled();
    expect(video.play.callCount).to.equal(1);
    expect(player.playing).to.be.true;
    player.pause();
    await settled();
    expect(video.pause.callCount).to.equal(1);
    expect(player.playing).to.be.false;
  });

  test('mute sets the volume to 0', async () => {
    const { player, video } = await createPlayer();
    player.mute();
    await settled();
    expect(player.muted).to.be.true;
    expect(video.volume).to.equal(0);
  });
});

suite('events', () => {
  ['play', 'pause', 'ended'].forEach((type) => {
    test(`${type} is fired when the video fires it`, async () => {
      const { player, video } = await createPlayer();
      const events = record(player, type);
      video.currentTime = 12;
      video.dispatchEvent(new Event(type));
      expect(events).to.have.lengthOf(1);
      expect(events[0].detail).to.deep.equal({ currentTime: 12 });
      expect(events[0].bubbles).to.be.true;
    });
  });

  test('loadedmetadata is fired with the duration', async () => {
    const { player, video } = await createPlayer();
    const events = record(player, 'loadedmetadata');
    video.dispatchEvent(new Event('loadedmetadata'));
    expect(events).to.have.lengthOf(1);
    expect(events[0].detail).to.deep.equal({ duration: DURATION });
  });

  test('enterFullscreen and exitFullscreen follow the browser', async () => {
    const { player, video } = await createPlayer();
    const entered = record(player, 'enterFullscreen');
    const exited = record(player, 'exitFullscreen');
    video.currentTime = 12;

    override(document, 'fullscreenElement', player);
    player.dispatchEvent(new Event('fullscreenchange', { bubbles: true }));
    await settled();
    expect(entered).to.have.lengthOf(1);
    expect(entered[0].detail).to.deep.equal({ currentTime: 12 });
    expect(player.fullscreen).to.be.true;

    // Leaving with the Escape key only triggers the browser's own event.
    override(document, 'fullscreenElement', null);
    player.dispatchEvent(new Event('fullscreenchange', { bubbles: true }));
    await settled();
    expect(exited).to.have.lengthOf(1);
    expect(exited[0].detail).to.deep.equal({ currentTime: 12 });
    expect(player.fullscreen).to.be.false;
  });

  test('timeUpdated is fired when skipping', async () => {
    const { player } = await createPlayer();
    const events = record(player, 'timeUpdated');
    await press('right');
    expect(events).to.have.lengthOf(1);
    // Only the type: the value is the time from before the skip.
    expect(events[0].detail.currentTime).to.be.a('number');
  });

  test('volumeChange is fired with the new volume', async () => {
    const { player } = await createPlayer();
    const events = record(player, 'volumeChange');
    player.volume = 0.25;
    await settled();
    expect(events).to.have.lengthOf(1);
    expect(events[0].detail).to.deep.equal({ volume: 0.25 });
  });
});

suite('keyboard shortcuts', () => {
  ['space', 'p'].forEach((key) => {
    test(`${key} toggles play`, async () => {
      const { player, video } = await createPlayer();
      await press(key);
      expect(player.playing).to.be.true;
      expect(video.play.callCount).to.equal(1);
      await press(key);
      expect(player.playing).to.be.false;
      expect(video.pause.callCount).to.equal(1);
    });
  });

  test('m toggles mute and restores the volume', async () => {
    const { player } = await createPlayer();
    player.volume = 0.3;
    await settled();
    await press('m');
    expect(player.muted).to.be.true;
    await press('m');
    expect(player.volume).to.equal(0.3);
  });

  test('f toggles fullscreen', async () => {
    const { player } = await createPlayer();
    await press('f');
    expect(player.requestFullscreen.callCount).to.equal(1);
    await press('f');
    expect(document.exitFullscreen.callCount).to.equal(1);
  });

  test('left and right skip by skipBy seconds', async () => {
    const { player, video } = await createPlayer('skip-by="10"');
    video.currentTime = 50;
    await press('right');
    expect(video.currentTime).to.equal(60);
    expect(find(player, '#forward_pulse').classList.contains('on')).to.be.true;
    await press('left');
    await press('left');
    expect(video.currentTime).to.equal(40);
    expect(find(player, '#replay_pulse').classList.contains('on')).to.be.true;
  });

  test('up and down change the volume in steps of 0.05', async () => {
    const { player } = await createPlayer();
    player.volume = 0.3;
    await settled();
    await press('up');
    expect(player.volume).to.be.closeTo(0.35, 0.001);
    await press('down');
    await press('down');
    expect(player.volume).to.be.closeTo(0.25, 0.001);
  });

  test('the volume stays between 0 and 1', async () => {
    const { player } = await createPlayer();
    player.volume = 0.98;
    await settled();
    await press('up');
    expect(player.volume).to.equal(1);
    player.volume = 0.02;
    await settled();
    await press('down');
    expect(player.volume).to.equal(0);
  });

  test('space, up and down do not scroll the page', async () => {
    await createPlayer();
    const isPrevented = (key) => {
      const event = keyboardEventFor('keydown', KEYS[key]);
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(['space', 'up', 'down'].every(isPrevented)).to.be.true;
    expect(['p', 'm', 'left', 'right'].some(isPrevented)).to.be.false;
  });

  ['input', 'select', 'textarea'].forEach((tag) => {
    test(`are ignored while typing in a ${tag} element`, async () => {
      const { player } = await createPlayer();
      const field = await fixture(`<${tag}></${tag}>`);
      field.focus();
      await press('p');
      expect(player.playing).to.be.false;
    });
  });
});

suite('controls', () => {
  test('the large button plays the video', async () => {
    const { player, video } = await createPlayer();
    const button = find(player, '.large-btn');
    expect(isShown(button)).to.be.true;
    click(button);
    await settled();
    expect(video.play.callCount).to.equal(1);
    expect(isShown(button)).to.be.false;
  });

  test('the play button toggles play and offers a replay at the end', async () => {
    const { player, video } = await createPlayer();
    const button = find(player, '#play_icons');
    const tooltip = button.querySelector('.tooltip');
    expect(textOf(tooltip)).to.equal('Play');
    click(button);
    await settled();
    expect(textOf(tooltip)).to.equal('Pause');
    video.dispatchEvent(new Event('ended'));
    await settled();
    expect(textOf(tooltip)).to.equal('Replay');
    click(button);
    await settled();
    expect(player.playing).to.be.true;
    expect(player.ended).to.be.false;
  });

  test('the volume button toggles mute', async () => {
    const { player } = await createPlayer();
    const button = find(player, '#volume_icons');
    expect(textOf(button.querySelector('.tooltip'))).to.equal('Volume');
    click(button);
    await settled();
    expect(player.muted).to.be.true;
    expect(textOf(button.querySelector('.tooltip'))).to.equal('Mute');
  });

  test('the fullscreen button and double-clicking toggle fullscreen', async () => {
    const { player, video } = await createPlayer();
    const button = find(player, '#fullscreen_icons');
    click(button);
    await settled();
    expect(player.requestFullscreen.callCount).to.equal(1);
    expect(textOf(button.querySelector('.tooltip'))).to.equal('Exit Fullscreen');
    dblClick(video);
    await settled();
    expect(document.exitFullscreen.callCount).to.equal(1);
    expect(textOf(button.querySelector('.tooltip'))).to.equal('Fullscreen');
  });

  test('the elapsed time and timeline follow the video', async () => {
    const { player, video } = await createPlayer();
    player.play();
    await settled();
    video.currentTime = 90;
    video.dispatchEvent(new Event('timeupdate'));
    await settled();
    expect(textOf(find(player, '#current_time'))).to.equal('1:30');
    expect(thumbFraction(player, '')).to.be.closeTo(0.75, 0.01);
  });

  test('the timeline keeps its position when the window is resized', async () => {
    const { player, video } = await createPlayer();
    video.currentTime = 60;
    player.style.width = '900px';
    window.dispatchEvent(new Event('resize'));
    await settled();
    expect(thumbFraction(player, '')).to.be.closeTo(0.5, 0.01);
  });
});

suite('timeline slider', () => {
  test('pressing and dragging seeks the video', async () => {
    const { player, video } = await createPlayer();
    makeMouseEvent('mousedown', pointOn(player, '', 0.25), find(player, '#track_slider'));
    await settled();
    expect(video.currentTime).to.be.closeTo(30, 0.5);
    makeMouseEvent('mousemove', pointOn(player, '', 0.75), document);
    await settled();
    expect(video.currentTime).to.be.closeTo(90, 0.5);
    expect(player.time).to.be.closeTo(90, 0.5);
    expect(thumbFraction(player, '')).to.be.closeTo(0.75, 0.01);
    makeMouseEvent('mouseup', pointOn(player, '', 0.75), document);
    makeMouseEvent('mousemove', pointOn(player, '', 0.1), document);
    await settled();
    expect(video.currentTime).to.be.closeTo(90, 0.5);
  });

  test('dragging past the ends stops at the start and the end', async () => {
    const { player, video } = await createPlayer();
    makeMouseEvent('mousedown', pointOn(player, '', 0.5), find(player, '#track_slider'));
    makeMouseEvent('mousemove', pointOn(player, '', 2), document);
    await settled();
    expect(video.currentTime).to.equal(DURATION);
    makeMouseEvent('mousemove', pointOn(player, '', -1), document);
    await settled();
    expect(video.currentTime).to.equal(0);
    makeMouseEvent('mouseup', pointOn(player, '', 0), document);
  });

  test('playback pauses during a drag and then resumes', async () => {
    const { player } = await createPlayer();
    player.play();
    await settled();
    makeMouseEvent('mousedown', pointOn(player, '', 0.5), find(player, '#track_slider'));
    await settled();
    expect(player.playing).to.be.false;
    makeMouseEvent('mouseup', pointOn(player, '', 0.5), document);
    await settled();
    expect(player.playing).to.be.true;
  });

  test('a paused video stays paused after a drag', async () => {
    const { player } = await createPlayer();
    makeMouseEvent('mousedown', pointOn(player, '', 0.5), find(player, '#track_slider'));
    makeMouseEvent('mouseup', pointOn(player, '', 0.5), document);
    await settled();
    expect(player.playing).to.be.false;
  });

  test('only the main mouse button seeks', async () => {
    const { player, video } = await createPlayer();
    find(player, '#track_slider').dispatchEvent(new MouseEvent('mousedown', {
      bubbles: true, composed: true, button: 2, clientX: pointOn(player, '', 0.5).x
    }));
    await settled();
    expect(video.currentTime).to.equal(0);
  });

  test('dragging by touch seeks the video', async () => {
    const { player, video } = await createPlayer();
    touch('touchstart', find(player, '#track_slider'), pointOn(player, '', 0.25));
    await settled();
    expect(video.currentTime).to.be.closeTo(30, 0.5);
    touch('touchmove', document, pointOn(player, '', 0.5));
    await settled();
    expect(video.currentTime).to.be.closeTo(60, 0.5);
    touch('touchend', document);
    touch('touchmove', document, pointOn(player, '', 0.1));
    await settled();
    expect(video.currentTime).to.be.closeTo(60, 0.5);
  });
});

suite('volume slider', () => {
  test('pressing and dragging changes the volume', async () => {
    const { player, video } = await createPlayer();
    makeMouseEvent('mousedown', pointOn(player, 'volume_', 0.2), find(player, '#volume_track_slider'));
    await settled();
    expect(video.volume).to.be.closeTo(0.2, 0.02);
    makeMouseEvent('mousemove', pointOn(player, 'volume_', 0.8), document);
    await settled();
    expect(video.volume).to.be.closeTo(0.8, 0.02);
    expect(player.volume).to.be.closeTo(0.8, 0.02);
    makeMouseEvent('mousemove', pointOn(player, 'volume_', -1), document);
    await settled();
    expect(player.muted).to.be.true;
    makeMouseEvent('mouseup', pointOn(player, 'volume_', 0), document);
    makeMouseEvent('mousemove', pointOn(player, 'volume_', 0.5), document);
    await settled();
    expect(player.volume).to.equal(0);
  });

  test('dragging it does not seek or pause the video', async () => {
    const { player, video } = await createPlayer();
    player.play();
    await settled();
    makeMouseEvent('mousedown', pointOn(player, 'volume_', 0.2), find(player, '#volume_track_slider'));
    makeMouseEvent('mouseup', pointOn(player, 'volume_', 0.2), document);
    await settled();
    expect(video.currentTime).to.equal(0);
    expect(player.playing).to.be.true;
  });
});

suite('preview bubble', () => {
  const hover = (player, type, fraction) => {
    const track = find(player, '#track_slider').parentElement;
    const { left, top, width } = track.getBoundingClientRect();
    makeMouseEvent(type, { x: left + fraction * width, y: top }, track);
  };

  test('appears over the timeline with the time under the pointer', async () => {
    const { player } = await createPlayer();
    const preview = find(player, '#time_preview');
    expect(getComputedStyle(preview).opacity).to.equal('0');
    hover(player, 'mouseenter', 0.25);
    hover(player, 'mousemove', 0.25);
    await settled();
    expect(getComputedStyle(preview).opacity).to.equal('1');
    expect(textOf(preview)).to.equal('0:30');
    hover(player, 'mouseleave', 0.25);
    await settled();
    expect(getComputedStyle(preview).opacity).to.equal('0');
  });

  test('stays inside the player', async () => {
    const { player } = await createPlayer();
    const preview = find(player, '#time_preview');
    const bounds = player.getBoundingClientRect();
    hover(player, 'mouseenter', 0);
    hover(player, 'mousemove', 0);
    await settled();
    expect(preview.getBoundingClientRect().left).to.be.at.least(bounds.left);
    hover(player, 'mousemove', 1);
    await settled();
    expect(preview.getBoundingClientRect().right).to.be.at.most(bounds.right);
  });

  test('is not shown when timelinePreview is false', async () => {
    const { player } = await createPlayer();
    player.timelinePreview = false;
    await settled();
    hover(player, 'mouseenter', 0.25);
    hover(player, 'mousemove', 0.25);
    await settled();
    expect(isShown(find(player, '#time_preview'))).to.be.false;
  });
});

suite('options menu', () => {
  test('opens and closes with the options button', async () => {
    const { player } = await createPlayer();
    const menu = find(player, '#menu');
    expect(isShown(menu)).to.be.false;
    click(find(player, '#settings_icon'));
    await settled();
    expect(isShown(menu)).to.be.true;
    expect(menuItem(player, 'CAPTION')).to.exist;
    expect(menuItem(player, 'DOWNLOAD')).to.exist;
    click(find(player, '#settings_icon'));
    await settled();
    expect(isShown(menu)).to.be.false;
  });

  test('picture-in-picture is offered when the browser supports it', async () => {
    override(document, 'pictureInPictureEnabled', true);
    override(document, 'pictureInPictureElement', null);
    override(document, 'exitPictureInPicture', sinon.stub().resolves());
    const { player, video } = await createPlayer();
    const item = menuItem(player, 'PICTURE-IN-PICTURE');
    click(item);
    expect(video.requestPictureInPicture.callCount).to.equal(1);

    override(document, 'pictureInPictureElement', player);
    click(item);
    expect(document.exitPictureInPicture.callCount).to.equal(1);
    expect(video.requestPictureInPicture.callCount).to.equal(1);
  });

  test('picture-in-picture is left out when the browser does not support it', async () => {
    override(document, 'pictureInPictureEnabled', false);
    const { player } = await createPlayer();
    expect(menuItem(player, 'PICTURE-IN-PICTURE')).to.be.undefined;
  });
});

suite('double-tap to skip', () => {
  const tapTwice = async (player, region, gap) => {
    const clock = sinon.useFakeTimers({ now: 1000000, toFake: ['Date'] });
    touch('touchstart', find(player, region));
    clock.tick(gap);
    touch('touchstart', find(player, region));
    clock.restore();
    await settled();
  };

  test('the right side skips ahead', async () => {
    const { player, video } = await createPlayer('skip-by="10"');
    video.currentTime = 50;
    await tapTwice(player, '#region_right', 200);
    expect(video.currentTime).to.equal(60);
    expect(find(player, '#forward_pulse').classList.contains('on')).to.be.true;
  });

  test('the left side skips back', async () => {
    const { player, video } = await createPlayer('skip-by="10"');
    video.currentTime = 50;
    await tapTwice(player, '#region_left', 200);
    expect(video.currentTime).to.equal(40);
    expect(find(player, '#replay_pulse').classList.contains('on')).to.be.true;
  });

  test('two slow taps do not skip', async () => {
    const { player, video } = await createPlayer();
    video.currentTime = 50;
    await tapTwice(player, '#region_right', 600);
    expect(video.currentTime).to.equal(50);
  });
});

suite('touch layout', () => {
  [['iOS', IPHONE], ['Android', ANDROID]].forEach(([name, userAgent]) => {
    test(`is used on ${name}`, async () => {
      override(navigator, 'userAgent', userAgent);
      // Loading the metadata fails here. See the known bugs below.
      const { player } = await createPlayer('', { metadata: false });
      expect(player.touchDevice).to.be.true;
      expect(player.hasAttribute('touch-device')).to.be.true;
      expect(isShown(find(player, '#volume_icons'))).to.be.false;
      expect(isShown(find(player, '#volume_track'))).to.be.false;
      expect(isShown(find(player, '#fullscreen_icons'))).to.be.true;
      // The remaining buttons move to the right edge.
      const buttons = find(player, '#settings_icon').getBoundingClientRect();
      expect(buttons.right).to.be.closeTo(find(player, '.right').getBoundingClientRect().right, 1);
    });
  });

  test('is not used on a desktop', async () => {
    override(navigator, 'userAgent', MAC);
    const { player } = await createPlayer();
    expect(player.touchDevice).to.be.false;
    expect(player.hasAttribute('touch-device')).to.be.false;
    expect(isShown(find(player, '#volume_icons'))).to.be.true;
    expect(isShown(find(player, '#volume_track'))).to.be.true;
  });
});

suite('custom CSS properties', () => {
  // The hover colors are left out, because scripted events do not trigger :hover.
  [
    ['--video-title-color', '#video_title', 'color'],
    ['--video-large-play-button-color', '.large-btn', 'backgroundColor'],
    ['--video-track-bar-color', '#track_slider', 'backgroundColor'],
    ['--video-track-fill-color', '#track_fill', 'backgroundColor'],
    ['--video-thumb-color', '#track_thumb', 'backgroundColor'],
    ['--video-time-preview-background-color', '#time_preview', 'backgroundColor'],
    ['--video-menu-background-color', '#menu', 'backgroundColor'],
    ['--video-menu-item-color', '.menu-item', 'backgroundColor'],
    ['--video-menu-item-icon-color', '.menu-item iron-icon', 'fill'],
    ['--video-tooltip-background-color', '.tooltip', 'backgroundColor'],
    ['--video-pulse-icon-color', '#forward_pulse', 'backgroundColor']
  ].forEach(([property, selector, style]) => {
    test(`${property} is used`, async () => {
      const parent = await fixture(`<div style="${property}: rgb(1, 2, 3)"><mp4-video-player></mp4-video-player></div>`);
      await settled();
      const element = find(parent.firstElementChild, selector);
      expect(getComputedStyle(element)[style]).to.equal('rgb(1, 2, 3)');
    });
  });

  test('--video-font-family is used', async () => {
    const parent = await fixture('<div style="--video-font-family: Courier"><mp4-video-player></mp4-video-player></div>');
    expect(getComputedStyle(parent.firstElementChild).fontFamily).to.match(/^"?Courier"?,/);
  });
});

suite('known bugs', () => {
  knownBug('THU-123 setting time seeks the video', async () => {
    const { player, video } = await createPlayer();
    video.currentTime = 10;
    player.time = 30;
    await settled();
    expect(video.currentTime).to.equal(30);
  });

  knownBug('THU-124 the download option links to the video', async () => {
    const { player } = await createPlayer('src="data:video/mp4;base64,"');
    const link = menuItem(player, 'DOWNLOAD').querySelector('a');
    expect(link.getAttribute('href')).to.equal('data:video/mp4;base64,');
  });

  // The volume is only applied once the metadata has loaded. Until then it is 1.
  knownBug('THU-125 the video has the volume of the player from the start', async () => {
    const { player, video } = await createPlayer('', { metadata: false });
    expect(video.volume).to.equal(player.volume);
  });

  knownBug('THU-126 document.createElement creates a player', async () => {
    const player = hideReportedErrors(() => document.createElement('mp4-video-player'));
    expect(player).to.be.an.instanceof(customElements.get('mp4-video-player'));
  });

  knownBug('THU-127 a removed player ignores key presses', async () => {
    const { player } = await createPlayer();
    player.remove();
    await press('p');
    expect(player.playing).to.be.false;
  });

  // The player tries to move the volume slider, which the touch layout leaves out.
  knownBug('the duration is shown on touch devices', async () => {
    override(navigator, 'userAgent', IPHONE);
    const { player, video } = await createPlayer('', { metadata: false });
    hideReportedErrors(() => video.dispatchEvent(new Event('loadedmetadata')));
    await settled();
    expect(textOf(find(player, '#total_duration'))).to.equal('2:00');
  });
});
