// The README picture. The readme-screenshots skill in .claude/skills/ explains how to take it.
export default {
  name: 'draw-and-guess',
  background: '#c9d8f0',
  // Skips drawings until Mia can choose "snow globe", then draws one with her phone's own buttons.
  async play({ party, tap, until, wait }) {
    const p = await party(['Leo', 'Zara', 'Sam', 'Noor']);
    await p.start('sketch');
    await until(async () => {
      for (let i = 0; i < 10; i++) {
        const { phase, sketch } = p.state();
        if (phase === 'sketchover') await p.start('sketch');
        else if (phase === 'choose' && sketch.drawer === 'Mia' && await tap(p.phone, 'snow globe')) return true;
        else if (sketch) await p.host('sketchnext', { n: sketch.n, phase });
        await wait(15);
      }
      return false;
    }, 'the word snow globe');
    await until(() => p.state().phase === 'sketch', 'the drawing');
    const circle = (x, y, r) => Array.from({ length: 41 }, (_, i) => [x + r * Math.sin(i * Math.PI / 20), y - r * Math.cos(i * Math.PI / 20)]);
    // Each line is a colour, a size and its points.
    const lines = [[5, 2, [[.2, .95], [.8, .95]]], [6, 1, circle(.5, .5, .47)], [0, 1, circle(.5, .7, .21)], [0, 1, circle(.5, .37, .13)], [0, 2, [[.42, .2], [.58, .2]]], [0, 2, [[.44, .13], [.56, .13]]], [0, 1, [[.36, .24], [.64, .24]]],
      [0, 1, [[.45, .34], [.45, .34]]], [0, 1, [[.55, .34], [.55, .34]]], [2, 1, [[.5, .39], [.61, .41]]], [7, 1, [[.31, .62], [.12, .48]]], [7, 1, [[.69, .62], [.88, .46]]], [1, 2, [[.41, .5], [.59, .5]]],
      [0, 1, [[.5, .64], [.5, .64]]], [0, 1, [[.5, .74], [.5, .74]]]];
    await p.phone.run(`(() => {
      const canvas = document.querySelector('canvas'), box = canvas.getBoundingClientRect(), buttons = document.querySelectorAll('.pens button');
      const send = (type, [x, y]) => canvas.dispatchEvent(new PointerEvent(type, { pointerId: 1, clientX: box.x + x * box.width, clientY: box.y + y * box.height }));
      for (const [color, size, points] of ${JSON.stringify(lines)}) {
        buttons[color].click(); buttons[10 + size].click();
        send('pointerdown', points[0]); for (const at of points) send('pointermove', at); send('pointerup', points.at(-1));
      }
    })()`);
    const { n } = p.state().sketch;
    for (const [i, text] of ['penguin', 'a snowman', 'snow glob', 'snow globe'].entries()) await p.others[i].post('guess', { n, text });
    await until(() => p.state().sketch.guesses.length === 4, 'the guesses');
    await wait(900);
    return [await p.both()];
  },
};
