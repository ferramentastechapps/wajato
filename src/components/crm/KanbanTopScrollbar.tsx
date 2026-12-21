'use client';

import React, { useEffect, useRef, useState } from 'react';

export interface KanbanScrollTarget {
  stageId: string | null;
  nonce: number;
}

export function useKanbanScroll({
  stageCount,
  showUnassigned,
  scrollTarget,
}: {
  stageCount: number;
  showUnassigned: boolean;
  scrollTarget?: KanbanScrollTarget | null;
}) {
  const topScrollRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const columnRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const ignoringTopScrollRef = useRef(false);
  const ignoringBoardScrollRef = useRef(false);
  const [scrollWidth, setScrollWidth] = useState(0);
  const [clientWidth, setClientWidth] = useState(0);

  useEffect(() => {
    const boardEl = boardRef.current;
    if (!boardEl) return;

    const updateDims = () => {
      setScrollWidth(boardEl.scrollWidth);
      setClientWidth(boardEl.clientWidth);
      if (
        topScrollRef.current &&
        Math.abs(topScrollRef.current.scrollLeft - boardEl.scrollLeft) >= 1
      ) {
        ignoringTopScrollRef.current = true;
        topScrollRef.current.scrollLeft = boardEl.scrollLeft;
        requestAnimationFrame(() => {
          ignoringTopScrollRef.current = false;
        });
      }
    };

    updateDims();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateDims);
    observer.observe(boardEl);
    return () => observer.disconnect();
  }, [stageCount, showUnassigned]);

  useEffect(() => {
    if (!scrollTarget) return;
    const boardEl = boardRef.current;
    if (!boardEl) return;

    if (!scrollTarget.stageId) {
      boardEl.scrollTo({ left: 0, behavior: 'smooth' });
      return;
    }

    const colEl = columnRefs.current.get(scrollTarget.stageId);
    if (!colEl) return;

    const boardRect = boardEl.getBoundingClientRect();
    const colRect = colEl.getBoundingClientRect();
    const targetLeft = Math.max(
      0,
      boardEl.scrollLeft + (colRect.left - boardRect.left)
    );
    boardEl.scrollTo({ left: targetLeft, behavior: 'smooth' });
  }, [scrollTarget]);

  const handleTopScroll = () => {
    if (ignoringTopScrollRef.current) {
      ignoringTopScrollRef.current = false;
      return;
    }
    const topEl = topScrollRef.current;
    const boardEl = boardRef.current;
    if (!topEl || !boardEl) return;
    if (Math.abs(boardEl.scrollLeft - topEl.scrollLeft) < 1) return;

    ignoringBoardScrollRef.current = true;
    boardEl.scrollLeft = topEl.scrollLeft;
    requestAnimationFrame(() => {
      ignoringBoardScrollRef.current = false;
    });
  };

  const handleBoardScroll = () => {
    if (ignoringBoardScrollRef.current) {
      ignoringBoardScrollRef.current = false;
      return;
    }
    const topEl = topScrollRef.current;
    const boardEl = boardRef.current;
    if (!topEl || !boardEl) return;
    if (Math.abs(topEl.scrollLeft - boardEl.scrollLeft) < 1) return;

    ignoringTopScrollRef.current = true;
    topEl.scrollLeft = boardEl.scrollLeft;
    requestAnimationFrame(() => {
      ignoringTopScrollRef.current = false;
    });
  };

  const setColumnRef = (stageId: string) => (el: HTMLDivElement | null) => {
    if (el) columnRefs.current.set(stageId, el);
    else columnRefs.current.delete(stageId);
  };

  return {
    topScrollRef,
    boardRef,
    scrollWidth,
    hasHorizontalOverflow: scrollWidth > clientWidth + 2,
    handleTopScroll,
    handleBoardScroll,
    setColumnRef,
  };
}

export function KanbanTopScrollbar({
  topScrollRef,
  scrollWidth,
  visible,
  onScroll,
}: {
  topScrollRef: React.RefObject<HTMLDivElement | null>;
  scrollWidth: number;
  visible: boolean;
  onScroll: () => void;
}) {
  if (!visible) return null;

  return (
    <div
      style={{
        position: 'sticky',
        top: 'var(--header-height, 64px)',
        zIndex: 6,
        background: 'var(--bg-primary)',
        paddingTop: '0.2rem',
        paddingBottom: '0.45rem',
        marginBottom: '0.35rem',
      }}
    >
      <div
        ref={topScrollRef}
        onScroll={onScroll}
        className="kanban-top-scrollbar"
        aria-label="Barra de rolagem horizontal do funil"
        style={{
          overflowX: 'auto',
          overflowY: 'hidden',
          width: '100%',
        }}
      >
        <div
          style={{
            width: `${scrollWidth}px`,
            height: '1px',
          }}
        />
      </div>
    </div>
  );
}
