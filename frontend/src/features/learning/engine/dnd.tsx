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
import type { CSSProperties, ReactNode } from 'react';

import { cn } from '@/lib/cn';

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
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor),
  );
  const handleEnd = ({ active, over }: DragEndEvent) => {
    if (over) onDrop(String(active.id), String(over.id));
  };
  return (
    <DndContext sensors={sensors} onDragEnd={handleEnd}>
      {children}
    </DndContext>
  );
}

export function Draggable({
  id,
  disabled,
  children,
  className,
}: {
  id: string;
  disabled?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const { setNodeRef, listeners, attributes, transform, isDragging } = useDraggable({
    id,
    disabled,
  });
  const style: CSSProperties | undefined = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;
  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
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
