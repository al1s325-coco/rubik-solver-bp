# rubik-solver-bp

Entry for make.fun's "Build the best Rubik's Cube solver, 6 December 2026"
(https://make.fun/bounty/rubiks-cube-solver-01-run-20261206).

`node main.ts` reads `/input/<id>/cube.txt` and writes `/output/<id>/solution.txt`.

Kociemba two-phase search in six views (three rotations about the URF-DBL diagonal, each also inverted). Phase 1
uses slice-twist, slice-flip and twist-flip pruning tables, and the other two rotations' phase-1 bounds cut any branch
that cannot beat the best length found so far. Phase 1 deepens exhaustively, so the answer shrinks toward the
optimum. Every table is built at start; the search stops on a fixed node budget, never the clock, so two runs write
the same bytes. No dependencies.
