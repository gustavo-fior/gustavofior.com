type Turn = { element: Element; play: (done: () => void) => void };

// There is only one marker: highlights visible together share it, so they play
// one after the other, in reading order.
const waiting: Turn[] = [];
let current: Turn | null = null;

const playNext = () => {
  if (current) return;

  waiting.sort((a, b) =>
    a.element.compareDocumentPosition(b.element) &
    Node.DOCUMENT_POSITION_FOLLOWING
      ? -1
      : 1,
  );

  const turn = waiting.shift();
  if (!turn) return;

  current = turn;
  turn.play(() => release(turn));
};

const release = (turn: Turn) => {
  if (current !== turn) return;
  current = null;
  playNext();
};

/** Calls `play` once the marker is free. Returns a function that gives up the turn. */
export const waitForMarker = (element: Element, play: Turn["play"]) => {
  const turn = { element, play };
  waiting.push(turn);
  // Wait a frame so highlights that show up together can be put in order.
  requestAnimationFrame(playNext);

  return () => {
    const index = waiting.indexOf(turn);
    if (index !== -1) waiting.splice(index, 1);
    release(turn);
  };
};
