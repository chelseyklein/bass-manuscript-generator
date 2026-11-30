// Shared option matrix for the build() regression guard (CommonJS, node-only).
// Produces the same `o` objects that index.html's go() passes to build().
function combos() {
  const out = [];
  for (const land of [false, true])
    for (const fb of ['each', 'top', 'none'])
      for (const real of [true, false])
        for (const tab of [true, false])
          for (const notes of [0, 1, 2, 3])
            for (const npos of ['each', 'top'])
              for (const str of [4, 5, 6])
                for (const frt of [12, 15, 20, 24])
                  for (const paper of ['letter', 'a4'])
                    out.push({ land, fb, real, tab, notes, npos, sys: 5, str, frt, paper });
  return out;
}
module.exports = { combos };
