import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import type { ReactNode } from 'react';

interface GridProps {
  ids: string[];
  onMove: (activeId: string, overId?: string) => void;
  className: string;
  children: ReactNode;
}

/** Cuadrícula de una zona cuyas tarjetas se reordenan arrastrando. */
export function SortableGrid({ ids, onMove, className, children }: GridProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={({ active, over }) => onMove(String(active.id), over ? String(over.id) : undefined)}
    >
      <SortableContext items={ids} strategy={rectSortingStrategy}>
        <div className={className}>{children}</div>
      </SortableContext>
    </DndContext>
  );
}

interface CardProps {
  id: string;
  name: string;
  disabled: boolean;
  className: string;
  header: ReactNode;
  children: ReactNode;
}

// Solo el asa arrastra: así se puede seguir haciendo scroll tocando la tarjeta.
export function SortableCard({ id, name, disabled, className, header, children }: CardProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id, disabled });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`${className} ${isDragging ? 'relative z-10 shadow-lg' : ''}`}
    >
      <div className="flex items-center gap-2 mb-2">
        {!disabled && (
          <button
            type="button"
            ref={setActivatorNodeRef}
            aria-label={`Mover ${name}`}
            className="-ml-2 flex h-9 w-9 shrink-0 touch-none cursor-grab items-center justify-center rounded-lg text-island-dark/50 hover:bg-gray-100 active:cursor-grabbing"
            {...attributes}
            {...listeners}
          >
            <GripVertical size={16} />
          </button>
        )}
        {header}
      </div>
      {children}
    </div>
  );
}
