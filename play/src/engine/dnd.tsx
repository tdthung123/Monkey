import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { useRef, type CSSProperties, type ReactNode } from 'react';

import { cn } from '../cn';

/** A finger that moves less than this is tapping. */
const TAP_PX = 8;
/** The browser's own click comes this soon after the finger was lifted, if it comes. */
const CLICK_MS = 500;

/**
 * Drag and drop for touch screens and mice (dnd-kit). Every drag target can also be used
 * by tapping: tap the piece, then tap where it goes. Small hands and switch users find
 * that easier, and it keeps the runners testable.
 */
export function DragArea({
  onDrop,
  children,
}: {
  onDrop: (draggedId: string, targetId: string) => void;
  children: ReactNode;
}) {
  const sensors = useSensors(
    // A short move starts a drag; a plain tap stays a tap.
    useSensor(PointerSensor, { activationConstraint: { distance: TAP_PX } }),
    useSensor(KeyboardSensor),
  );
  const handleEnd = ({ active, over }: DragEndEvent) => {
    if (over) onDrop(String(active.id), String(over.id));
  };
  return (
    // Everything fits on the screen. A page that moves by itself under the finger makes children
    // miss, and after it some phones lose the next tap.
    <DndContext sensors={sensors} onDragEnd={handleEnd} autoScroll={false}>
      {children}
    </DndContext>
  );
}

export function Draggable({
  id,
  disabled,
  onTap,
  children,
  className,
}: {
  id: string;
  disabled?: boolean;
  onTap: () => void;
  children: ReactNode;
  className?: string;
}) {
  const { setNodeRef, listeners, attributes, transform, isDragging } = useDraggable({
    id,
    disabled,
  });
  // After a drag on a touch screen Chrome sometimes sends no click for the next tap, and the piece
  // would seem dead. So a tap is told from where the finger lands and lifts; clicks without a
  // finger or a mouse (keyboard, screen reader) count as well.
  const landed = useRef<{ x: number; y: number } | null>(null);
  const tapped = useRef(-CLICK_MS);
  const style: CSSProperties | undefined = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;
  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      onPointerDown={(e) => {
        landed.current = { x: e.clientX, y: e.clientY };
        listeners?.onPointerDown?.(e);
      }}
      onPointerUp={(e) => {
        const from = landed.current;
        landed.current = null;
        if (!from || disabled || Math.hypot(e.clientX - from.x, e.clientY - from.y) >= TAP_PX)
          return;
        tapped.current = e.timeStamp;
        onTap();
      }}
      onPointerCancel={() => (landed.current = null)}
      onClick={(e) => {
        if (!disabled && e.timeStamp - tapped.current >= CLICK_MS) onTap();
      }}
      // Buttons inside handle the tap path; the wrapper itself is not a tab stop.
      tabIndex={-1}
      role={undefined}
      className={cn('touch-none', isDragging && 'z-20 scale-105 drop-shadow-xl', className)}
    >
      {children}
    </div>
  );
}

export function DropZone({
  id,
  children,
  className,
}: {
  id: string;
  children: ReactNode;
  className?: string;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={cn(className, isOver && 'ring-4 ring-brand/50')}>
      {children}
    </div>
  );
}
