/**
 * @file Binary min-heap priority queue ordered by expiration epoch timestamp (`O(log N)` push/pop).
 * @description Powers deterministic OTP and 48-hour lock expiry scheduling without linear full scans.
 * @module @necxchange/backend/scheduler/minHeap
 */

const LEFT_MULTIPLIER = 2;

function swapHeapNodes(heap, idxA, idxB) {
  const temp = heap.at(idxA);
  heap.splice(idxA, 1, heap.at(idxB));
  heap.splice(idxB, 1, temp);
}

function siftUpNode(heap, startIdx) {
  let idx = startIdx;
  while (idx > 0) {
    const parentIdx = Math.floor((idx - 1) / LEFT_MULTIPLIER);
    if (heap.at(parentIdx).expiresAtMs <= heap.at(idx).expiresAtMs) {
      break;
    }
    swapHeapNodes(heap, parentIdx, idx);
    idx = parentIdx;
  }
}

function smallestChildIndex(heap, idx) {
  const leftIdx = idx * LEFT_MULTIPLIER + 1;
  const rightIdx = leftIdx + 1;
  if (leftIdx >= heap.length) {
    return -1;
  }
  if (rightIdx < heap.length && heap.at(rightIdx).expiresAtMs < heap.at(leftIdx).expiresAtMs) {
    return rightIdx;
  }
  return leftIdx;
}

function siftDownNode(heap, startIdx) {
  let idx = startIdx;
  while (idx < heap.length) {
    const childIdx = smallestChildIndex(heap, idx);
    if (childIdx === -1 || heap.at(idx).expiresAtMs <= heap.at(childIdx).expiresAtMs) {
      break;
    }
    swapHeapNodes(heap, idx, childIdx);
    idx = childIdx;
  }
}

function popRootNode(heap) {
  if (heap.length === 0) {
    return null;
  }
  const root = heap.at(0);
  const last = heap.pop();
  if (heap.length > 0 && last) {
    heap.splice(0, 1, last);
    siftDownNode(heap, 0);
  }
  return root;
}

/**
 * Create a min-heap keyed by numeric `expiresAtMs`.
 *
 * @returns {{ push: (item: { id: string, kind: string, expiresAtMs: number }) => void, peek: () => object|null, pop: () => object|null, size: () => number, clear: () => void }} Min-heap API.
 */
export function createMinHeap() {
  const heap = [];

  return {
    push(item) {
      heap.push(item);
      siftUpNode(heap, heap.length - 1);
    },
    peek: () => (heap.length > 0 ? heap.at(0) : null),
    pop: () => popRootNode(heap),
    size: () => heap.length,
    clear: () => {
      heap.length = 0;
    },
  };
}
