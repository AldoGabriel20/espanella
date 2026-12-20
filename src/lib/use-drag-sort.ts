"use client";

import * as React from "react";

/** Move the item at `from` to `to`. Out of range or equal indexes return the same array. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/** Props for an element that can be dragged to a new place in a list. */
export function useDragSort(onMove: (from: number, to: number) => void) {
  const dragging = React.useRef<number | null>(null);
  return (index: number) => ({
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      dragging.current = index;
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", String(index));
    },
    onDragOver: (e: React.DragEvent) => {
      if (dragging.current !== null) e.preventDefault();
    },
    onDrop: (e: React.DragEvent) => {
      if (dragging.current === null) return;
      e.preventDefault();
      const from = dragging.current;
      dragging.current = null;
      if (from !== index) onMove(from, index);
    },
    onDragEnd: () => {
      dragging.current = null;
    },
  });
}

/**
 * A list that can be reordered at once and saved in one call. The new order
 * shows immediately. If `save` fails the old order comes back and `failed` is true.
 */
export function useOrderedList<T extends { id: string }>(items: T[], save: (ids: string[]) => Promise<unknown>) {
  const [local, setLocal] = React.useState<T[] | null>(null);
  const [failed, setFailed] = React.useState<unknown>(null);
  const [last, setLast] = React.useState<{ from: number; to: number } | null>(null);
  const key = items.map((i) => i.id).join(",");

  // New server data replaces the optimistic order.
  React.useEffect(() => setLocal(null), [key]);

  const ordered = local ?? items;

  const move = React.useCallback(
    async (from: number, to: number) => {
      const next = moveItem(ordered, from, to);
      if (next === ordered) return;
      setLocal(next);
      setFailed(null);
      setLast({ from, to });
      try {
        await save(next.map((i) => i.id));
      } catch (err) {
        setLocal(null);
        setLast(null);
        setFailed(err);
      }
    },
    [ordered, save]
  );

  return { ordered, move, failed, last };
}
